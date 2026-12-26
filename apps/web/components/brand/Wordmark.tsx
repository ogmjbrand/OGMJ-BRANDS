import Image from 'next/image'
import Link from 'next/link'

type WordmarkSize = 'sm' | 'md' | 'lg'

const MARK_PX: Record<WordmarkSize, number> = { sm: 24, md: 32, lg: 44 }
const TEXT_SIZE: Record<WordmarkSize, string> = { sm: 'text-sm', md: 'text-base', lg: 'text-xl' }

interface WordmarkProps {
  href?: string
  size?: WordmarkSize
  /** Small line under the name, such as "Business OS" or "Agency". */
  tagline?: string
  className?: string
  priority?: boolean
}

/**
 * The OGMJ BRANDS crest and name, set in the brand serif with "OGMJ" in gold.
 * Use it wherever the site shows the logo so the brand reads the same everywhere.
 */
export default function Wordmark({ href = '/', size = 'md', tagline, className, priority }: WordmarkProps) {
  const px = MARK_PX[size]

  return (
    <Link
      href={href}
      aria-label="OGMJ BRANDS home"
      className={`group inline-flex items-center gap-2.5 ${className ?? ''}`}
    >
      <Image
        src="/brand/ogmj-mark.png"
        alt=""
        width={px}
        height={px}
        style={{ width: px, height: px }}
        className="shrink-0 rounded-full object-cover ring-1 ring-gold/30 transition group-hover:ring-gold/60"
        priority={priority}
      />
      <span className="flex flex-col leading-none">
        <span className={`font-brand font-semibold tracking-[0.14em] text-gold ${TEXT_SIZE[size]}`}>
          OGMJ <span className="text-content">BRANDS</span>
        </span>
        {tagline ? (
          <span className="mt-1.5 text-[10px] font-medium uppercase tracking-[0.3em] text-content-muted">
            {tagline}
          </span>
        ) : null}
      </span>
    </Link>
  )
}
