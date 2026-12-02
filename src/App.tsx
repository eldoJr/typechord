import { Intro } from './components/Intro'
import { Stage } from './components/Stage'
import { useApp } from './store/app'

function App() {
  const phase = useApp((s) => s.phase)

  return (
    <>
      {/* The stage mounts as the intro starts closing, so it is revealed by the wipe. */}
      {phase !== 'intro' && <Stage />}
      {phase !== 'ready' && <Intro />}
    </>
  )
}

export default App
