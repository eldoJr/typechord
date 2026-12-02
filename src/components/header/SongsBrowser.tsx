import {
  Bell,
  ChevronLeft,
  ChevronRight,
  Church,
  Clock,
  Guitar,
  Music2,
  Search,
  Star,
  TreePine,
  X,
  type LucideIcon,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { iconFor, normalize, portraitFor, SONG_BY_ID, SONGS, type CoverIcon, type Song } from '../../songs/library'
import { playSong, stopSong } from '../../songs/select'
import { useSongs } from '../../store/songs'

type Filter = 'all' | 'history' | 'new'

const COVER_ICONS: Record<CoverIcon, LucideIcon> = {
  gospel: Church,
  christmas: TreePine,
  carol: Bell,
  traditional: Guitar,
  note: Music2,
}

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Song search and filters on the left, a horizontal row of song cards on the
 * right that runs off the edge of the screen. The row scrolls natively
 * (trackpad, touch, Tab), with the mouse wheel and previous/next buttons too.
 */
export function SongsBrowser({ onClose }: { onClose: () => void }) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const history = useSongs((s) => s.history)
  const currentId = useSongs((s) => s.currentId)
  const searchRef = useRef<HTMLInputElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const [edges, setEdges] = useState({ start: true, end: true })

  // History only matters with its filter on, so playing a song does not rebuild (and rewind) the row.
  const historyList = filter === 'history' ? history : null

  const songs = useMemo(() => {
    let list: Song[] = historyList
      ? historyList.flatMap((id) => SONG_BY_ID.get(id) ?? [])
      : filter === 'new'
        ? SONGS.filter((s) => s.isNew)
        : SONGS
    const q = normalize(query.trim())
    if (q) list = list.filter((s) => normalize(`${s.title} ${s.artist}`).includes(q))
    return list
  }, [filter, historyList, query])

  /** Whether the row can scroll further in each direction. Drives the buttons and edge fades. */
  const updateEdges = useCallback(() => {
    const track = trackRef.current
    if (!track) return
    const start = track.scrollLeft <= 1
    const end = track.scrollLeft + track.clientWidth >= track.scrollWidth - 1
    setEdges((e) => (e.start === start && e.end === end ? e : { start, end }))
  }, [])

  useEffect(() => {
    searchRef.current?.focus({ preventScroll: true })
  }, [])

  useEffect(() => {
    const track = trackRef.current
    if (!track) return
    // Vertical wheel scrolls the row sideways. Needs a non-passive listener to stop the page scroll.
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return
      e.preventDefault()
      track.scrollBy({ left: e.deltaY })
    }
    let frame = 0
    const onScroll = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(updateEdges)
    }
    const resize = new ResizeObserver(updateEdges)
    resize.observe(track)
    track.addEventListener('wheel', onWheel, { passive: false })
    track.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      resize.disconnect()
      track.removeEventListener('wheel', onWheel)
      track.removeEventListener('scroll', onScroll)
    }
  }, [updateEdges])

  // Back to the start of the row when the results change.
  useEffect(() => {
    trackRef.current?.scrollTo({ left: 0, behavior: 'auto' })
    updateEdges()
  }, [filter, query, updateEdges])

  /** Pages by the cards that fit, landing on a card edge (snapping does the final alignment). */
  const page = (direction: 1 | -1) => {
    const track = trackRef.current
    if (!track) return
    const cards = [...track.children] as HTMLElement[]
    // The snap padding keeps the first card clear of the previous button, so page to the same spot.
    const gutter = parseFloat(getComputedStyle(track).scrollPaddingInlineStart) || 0
    const left = track.scrollLeft + gutter
    const right = left + track.clientWidth
    const target =
      direction === 1
        ? // The first card that is not fully visible.
          cards.find((c) => c.offsetLeft + c.offsetWidth > right - 1)
        : // The card a full view back from the first visible one.
          [...cards].reverse().find((c) => c.offsetLeft < left - track.clientWidth + c.offsetWidth)
    track.scrollTo({
      left: target ? target.offsetLeft - gutter : direction === 1 ? track.scrollWidth : 0,
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    })
  }

  const toggleFilter = (next: Filter) => setFilter((f) => (f === next ? 'all' : next))

  const empty =
    filter === 'history' && history.length === 0
      ? 'Songs you play will show up here.'
      : query
        ? `No songs match “${query.trim()}”.`
        : 'No songs here yet.'

  return (
    <div
      className="songs"
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return
        // Stop here, so Esc does not also restart the typing session.
        e.stopPropagation()
        if (query) setQuery('')
        else onClose()
      }}
    >
      <div className="songs__controls">
        <label className="songs__search">
          <Search aria-hidden size={15} className="songs__search-icon" />
          <input
            ref={searchRef}
            type="text"
            inputMode="search"
            value={query}
            placeholder="Search songs"
            aria-label="Search songs"
            aria-controls="songs-track"
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query && (
            <button type="button" className="songs__clear" aria-label="Clear search" onClick={() => setQuery('')}>
              <X aria-hidden size={13} />
            </button>
          )}
        </label>
        <div className="songs__filters" role="group" aria-label="Filter songs">
          <button
            type="button"
            className="songs__filter"
            aria-pressed={filter === 'history'}
            onClick={() => toggleFilter('history')}
          >
            <Clock aria-hidden size={14} />
            Play history
          </button>
          <button
            type="button"
            className="songs__filter"
            aria-pressed={filter === 'new'}
            onClick={() => toggleFilter('new')}
          >
            <Star aria-hidden size={14} />
            New
          </button>
        </div>
      </div>

      <section
        className="carousel"
        aria-roledescription="carousel"
        aria-label="Songs"
        data-at-start={edges.start}
        data-at-end={edges.end}
      >
        {/* Before the track in DOM order, as the carousel pattern recommends. */}
        <button
          type="button"
          className="carousel__btn carousel__btn--prev"
          aria-label="Previous songs"
          aria-controls="songs-track"
          disabled={edges.start}
          onClick={() => page(-1)}
        >
          <ChevronLeft aria-hidden size={16} />
        </button>
        <button
          type="button"
          className="carousel__btn carousel__btn--next"
          aria-label="Next songs"
          aria-controls="songs-track"
          disabled={edges.end}
          onClick={() => page(1)}
        >
          <ChevronRight aria-hidden size={16} />
        </button>

        <div ref={trackRef} id="songs-track" className="carousel__track" role="list">
          {songs.length === 0 ? (
            <p className="songs__empty">{empty}</p>
          ) : (
            songs.map((song, i) => (
              <div key={song.id} role="listitem" className="carousel__item">
                <SongCard
                  song={song}
                  index={i}
                  playing={song.id === currentId}
                  onSelect={() => (song.id === currentId ? stopSong() : playSong(song.id))}
                />
              </div>
            ))
          )}
        </div>
      </section>
      <span className="sr-only" aria-live="polite">
        {songs.length === 0 ? empty : `${songs.length} songs`}
      </span>
    </div>
  )
}

interface SongCardProps {
  song: Song
  index: number
  playing: boolean
  onSelect: () => void
}

function SongCard({ song, index, playing, onSelect }: SongCardProps) {
  return (
    <button
      type="button"
      className="song-card"
      style={{ '--i': index } as React.CSSProperties}
      aria-pressed={playing}
      aria-label={`${song.title}, ${song.artist}${song.isNew ? ', new' : ''}`}
      // Long titles are cut off on the card; the tooltip shows them in full.
      title={`${song.title} · ${song.artist}`}
      onClick={onSelect}
    >
      <SongCover song={song} playing={playing} />
      <span className="song-card__text">
        <span className="song-card__title">{song.title}</span>
        <span className="song-card__artist">{song.artist}</span>
        {(playing || song.isNew) && (
          <span className="song-card__tag" data-kind={playing ? 'playing' : 'new'}>
            {playing ? 'Playing' : 'New'}
          </span>
        )}
      </span>
    </button>
  )
}

/** The composer's portrait when there is one, otherwise an icon for the genre. */
function SongCover({ song, playing }: { song: Song; playing: boolean }) {
  const portrait = portraitFor(song.artist)
  const Icon = COVER_ICONS[iconFor(song.artist)]

  return (
    <span className="song-card__cover" style={{ '--hue': song.hue } as React.CSSProperties} aria-hidden>
      {portrait ? (
        // Decorative: the card's label already names the artist.
        <img
          className="song-card__portrait"
          src={portrait}
          alt=""
          loading="lazy"
          decoding="async"
          width={160}
          height={160}
        />
      ) : (
        <Icon className="song-card__glyph" size={20} strokeWidth={2} />
      )}
      {playing && (
        <span className="song-card__eq">
          <i />
          <i />
          <i />
          <i />
        </span>
      )}
    </span>
  )
}
