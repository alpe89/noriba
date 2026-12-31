import { describe, expect, it } from 'vitest'
import { createFsrsScheduler } from '../src/adapters/fsrs-scheduler.ts'
import { createMemoryStore } from '../src/adapters/memory-store.ts'
import { StudyService } from '../src/application/study-service.ts'
import { SyncService } from '../src/application/sync-service.ts'
import type { RemoteRow } from '../src/domain/sync.ts'
import { SignedOutError, type RemoteStore } from '../src/ports/index.ts'

let now = 1_800_000_000_000
const tick = () => (now += 60_000)

function fakeRemote() {
  const rows = new Map<string, RemoteRow>()
  let clock = 1_000_000
  const remote = {
    rows,
    failure: undefined as Error | undefined,
    onPush: undefined as (() => Promise<unknown>) | undefined,
    pushes: 0,
    async pull(_: string, since: number) {
      if (remote.failure) throw remote.failure
      return structuredClone([...rows.values()].filter((r) => r.updated >= since))
    },
    async push(_: string, sent: { id: string; data: unknown }[]) {
      if (remote.failure) throw remote.failure
      remote.pushes++
      const copy = structuredClone(sent)
      await remote.onPush?.()
      clock += 100_000
      copy.forEach((r) => rows.set(r.id, { ...r, updated: clock }))
    },
  }
  return remote satisfies RemoteStore
}

async function device(remote: RemoteStore | undefined, store = createMemoryStore()) {
  const study = new StudyService(store, createFsrsScheduler(), () => now, 'en')
  await study.init()
  const sync = new SyncService(study, store, remote, 'en', 1e6)
  await sync.start()
  return { study, sync, store, card: (id: string) => study.getSnapshot().cards.get(id) }
}

describe('sincronizzazione', () => {
  it('porta sul secondo dispositivo i progressi fatti prima di avere un account', async () => {
    const store = createMemoryStore()
    const before = new StudyService(store, createFsrsScheduler(), () => now, 'en')
    await before.init()
    await before.answer('a', 'good')
    await before.updateSettings({ newPerDay: 25, knownDecks: ['a2'], voice: 'Samantha' })
    const remote = fakeRemote()
    const mac = await device(remote, store)
    await mac.sync.sync()
    const phone = await device(remote)
    await phone.sync.sync()
    expect(phone.card('a')).toEqual(mac.card('a'))
    expect(phone.study.getSnapshot().settings).toMatchObject({ newPerDay: 25, knownDecks: ['a2'], voice: null })
    expect((await phone.store.load()).cards).toHaveLength(1)
  })

  it('se la stessa carta è ripassata su due dispositivi senza rete vince il ripasso più recente', async () => {
    const remote = fakeRemote()
    const [mac, phone] = [await device(remote), await device(remote)]
    tick(); await mac.study.answer('a', 'good')
    tick(); await phone.study.answer('a', 'again')
    tick(); await phone.study.answer('b', 'good')
    await phone.sync.sync(); await mac.sync.sync(); await phone.sync.sync()
    expect(mac.card('a')).toEqual(phone.card('a'))
    expect(mac.card('a')!.lastReview).toBe(now - 60_000)
    expect(mac.card('b')).toBeDefined()
  })

  it('una carta annullata torna indietro anche altrove, e non ricompare', async () => {
    const remote = fakeRemote()
    const [mac, phone] = [await device(remote), await device(remote)]
    tick(); await mac.study.answer('a', 'good')
    tick(); await mac.study.answer('b', 'good')
    await mac.sync.sync(); await phone.sync.sync()
    const first = mac.card('a')
    await mac.study.undo()
    await mac.sync.sync(); await phone.sync.sync()
    expect(mac.card('b')).toBeUndefined()
    expect(phone.card('b')).toBeUndefined()
    tick(); await mac.study.answer('a', 'again')
    await mac.sync.sync()
    await mac.study.undo()
    await mac.sync.sync(); await phone.sync.sync()
    expect(phone.card('a')).toEqual(first)
  })

  it('un ripasso fatto altrove dopo un annullamento non si perde', async () => {
    const remote = fakeRemote()
    const [mac, phone] = [await device(remote), await device(remote)]
    tick(); await mac.study.answer('a', 'good')
    await mac.sync.sync(); await phone.sync.sync()
    await mac.study.undo()
    tick(); await phone.study.answer('a', 'good')
    await phone.sync.sync(); await mac.sync.sync(); await phone.sync.sync()
    expect(mac.card('a')).toEqual(phone.card('a'))
    expect(mac.card('a')!.reps).toBe(2)
  })

  it('senza rete tiene tutto e lo manda alla riapertura', async () => {
    const remote = fakeRemote()
    const store = createMemoryStore()
    const mac = await device(remote, store)
    remote.failure = new Error('offline')
    tick(); await mac.study.answer('a', 'good')
    await mac.sync.sync()
    expect(mac.sync.getStatus().phase).toBe('failed')
    remote.failure = undefined
    const reopened = await device(remote, store)
    await reopened.sync.sync()
    expect(remote.rows.has('a')).toBe(true)
    expect(reopened.sync.getStatus().phase).toBe('done')
  })

  it('un ripasso fatto durante l’invio parte al giro dopo', async () => {
    const remote = fakeRemote()
    const mac = await device(remote)
    tick(); await mac.study.answer('a', 'good')
    remote.onPush = async () => {
      remote.onPush = undefined
      tick()
      await mac.study.answer('a', 'good')
      await mac.study.updateSettings({ newPerDay: 40 })
    }
    await mac.sync.sync()
    expect((remote.rows.get('a')!.data as { reps: number }).reps).toBe(1)
    await mac.sync.sync()
    expect((remote.rows.get('a')!.data as { reps: number }).reps).toBe(2)
    expect(remote.rows.get('#settings')!.data).toMatchObject({ newPerDay: 40 })
  })

  it('i testi completati si sommano, le altre opzioni seguono chi le ha cambiate', async () => {
    const remote = fakeRemote()
    const [mac, phone] = [await device(remote), await device(remote)]
    await mac.sync.sync(); await phone.sync.sync()
    await mac.study.updateSettings({ readTexts: ['uno'], knownDecks: ['a2'] })
    await phone.study.updateSettings({ readTexts: ['due'] })
    await mac.sync.sync(); await phone.sync.sync(); await mac.sync.sync()
    expect(mac.study.getSnapshot().settings.readTexts.toSorted()).toEqual(['due', 'uno'])
    await mac.study.updateSettings({ knownDecks: [] })
    await mac.sync.sync(); await phone.sync.sync()
    expect(phone.study.getSnapshot().settings.knownDecks).toEqual([])
  })

  it('quando non c’è niente di nuovo non manda niente', async () => {
    const remote = fakeRemote()
    const mac = await device(remote)
    await mac.study.answer('a', 'good')
    await mac.sync.sync()
    await mac.sync.sync()
    expect(remote.pushes).toBe(1)
  })

  it('segnala l’accesso scaduto e ignora le righe rovinate', async () => {
    const remote = fakeRemote()
    remote.rows.set('x', { id: 'x', data: { id: 'x', due: 'domani' }, updated: 5 })
    const mac = await device(remote)
    await mac.sync.sync()
    expect(mac.card('x')).toBeUndefined()
    remote.failure = new SignedOutError()
    await mac.sync.sync()
    expect(mac.sync.getStatus().phase).toBe('signed-out')
  })

  it('senza account segna le modifiche per il prossimo accesso', async () => {
    const store = createMemoryStore()
    const alone = await device(undefined, store)
    await alone.study.answer('a', 'good')
    await alone.sync.sync()
    expect((await store.loadSync())!.pending).toEqual({ a: 0 })
  })
})
