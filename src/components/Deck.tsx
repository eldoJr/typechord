import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { SONG_BY_ID } from '../songs/library'
import { useSongs } from '../store/songs'
import { SongDetail } from './song/SongDetail'
import { SongResult } from './song/SongResult'
import { SongSessionBar } from './song/SongSessionBar'
import { StatsBar } from './StatsBar'
import { TypingArea } from './TypingArea'

/**
 * The center panel. Free play shows stats and words. With a song selected it
 * shows the song and its modes, then the song session, then the results.
 */
export function Deck() {
  const reduce = useReducedMotion()
  const song = useSongs((s) => (s.currentId ? SONG_BY_ID.get(s.currentId) : undefined))
  const status = useSongs((s) => s.status)

  const view = !song ? 'free' : status === 'ready' ? 'detail' : status === 'finished' ? 'result' : 'session'
  // The session keeps one key per song, so restarting does not replay the entrance.
  const key = song ? `${view}:${song.id}` : view

  return (
    <motion.section
      aria-label={song ? `Song: ${song.title}` : 'Typing'}
      className="deck"
      initial={reduce ? false : { opacity: 0, y: 24, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.9, delay: 0.4, ease: [0.16, 1, 0.3, 1] }}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={key}
          className="deck__view"
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: -8 }}
          transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
        >
          {view === 'free' && (
            <>
              <StatsBar />
              <TypingArea />
            </>
          )}
          {view === 'detail' && song && <SongDetail song={song} />}
          {view === 'session' && song && (
            <>
              <SongSessionBar song={song} />
              <TypingArea />
            </>
          )}
          {view === 'result' && song && <SongResult song={song} />}
        </motion.div>
      </AnimatePresence>
    </motion.section>
  )
}
