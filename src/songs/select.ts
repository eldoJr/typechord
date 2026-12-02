import { previewNote } from '../audio/engine'
import { resetMusic } from '../audio/music'
import { useSongs } from '../store/songs'
import { useTyping } from '../store/typing'
import { parseText } from '../typing/words'
import { SONG_BY_ID } from './library'

/**
 * Starts a song: typing now plays its melody, one note per correct letter.
 * Songs with lyrics also become the words to type.
 */
export function playSong(id: string): void {
  const song = SONG_BY_ID.get(id)
  if (!song) return
  useSongs.getState().setCurrent(id)
  useTyping.getState().setCustomWords(song.lyrics ? parseText(song.lyrics) : null)
  resetMusic()
  // First note as a preview. The click also unlocks audio if it is not running yet.
  previewNote(song.melody[0])
}

/** Back to free play, where each letter has its own note. */
export function stopSong(): void {
  const song = SONG_BY_ID.get(useSongs.getState().currentId ?? '')
  useSongs.getState().setCurrent(null)
  if (song?.lyrics) useTyping.getState().setCustomWords(null)
  resetMusic()
}
