import { Bell, Church, Guitar, Music2, TreePine, type LucideIcon } from 'lucide-react'
import { iconFor, portraitFor, type CoverIcon, type Song } from '../../songs/library'

const COVER_ICONS: Record<CoverIcon, LucideIcon> = {
  gospel: Church,
  christmas: TreePine,
  carol: Bell,
  traditional: Guitar,
  note: Music2,
}

interface SongCoverProps {
  song: Song
  /** Shows an equalizer over the cover. */
  playing?: boolean
  /** Icon size for covers without a portrait. */
  iconSize?: number
  className?: string
}

/** The composer's portrait when there is one, otherwise an icon for the genre. Decorative. */
export function SongCover({ song, playing = false, iconSize = 20, className = '' }: SongCoverProps) {
  const portrait = portraitFor(song.artist)
  const Icon = COVER_ICONS[iconFor(song.artist)]

  return (
    <span className={`cover ${className}`} style={{ '--hue': song.hue } as React.CSSProperties} aria-hidden>
      {portrait ? (
        <img
          className="cover__portrait"
          src={portrait}
          alt=""
          loading="lazy"
          decoding="async"
          width={160}
          height={160}
        />
      ) : (
        <Icon className="cover__glyph" size={iconSize} strokeWidth={2} />
      )}
      {playing && (
        <span className="cover__eq">
          <i />
          <i />
          <i />
          <i />
        </span>
      )}
    </span>
  )
}
