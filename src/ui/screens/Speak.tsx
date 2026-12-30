import { stationCode } from '../../domain/route.ts'
import { Icon } from '../components/Icon.tsx'
import { Native } from '../components/Native.tsx'
import { PageHead } from '../components/layout.tsx'
import { RouteList } from '../components/rail.tsx'
import { useApp } from '../context.ts'

export function Speak() {
  const { settings, course: { dialogues } } = useApp()
  const next = dialogues.find((d) => !settings.doneDialogues.includes(d.id))
  return (
    <>
      <PageHead native="会話" title="Parla">
        Situazioni reali. L’altra persona parla, tu rispondi ad alta voce, poi controlli.
      </PageHead>
      <RouteList
        line="phrases"
        stops={dialogues.map((d, i) => {
          const done = settings.doneDialogues.includes(d.id)
          return {
            href: `#dialogo-${d.id}`, code: stationCode('D', i), title: d.title, detail: d.scene,
            state: done ? 'done' : d === next ? 'here' : 'ahead',
            status: done ? 'Completato' : d === next ? 'Prossimo' : 'Da fare',
          }
        })}
      />
      <a className="side-link" href="#ascolto">
        <Native hidden>聴解</Native>
        <span><b>Ascolto</b><span>Senti una parola e scegli il significato</span></span>
        <Icon name="next" />
      </a>
    </>
  )
}
