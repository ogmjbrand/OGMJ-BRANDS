import Image from 'next/image'

/**
 * Full-screen brand backdrop: a black-and-white photo washed in OGMJ crimson,
 * with red and gold light on top and a dark veil so text and the frosted
 * glass panels stay readable.
 *
 * It sits behind the page content at -z-10, so the element that renders it
 * must be its own stacking context (`isolate`) with its dark background:
 * that background paints first, this layer next, then the content.
 */
export default function RedPhotoBackdrop({
  src,
  position = 'center',
}: {
  src: string
  /** CSS object-position for the photo, e.g. "70% 30%". */
  position?: string
}) {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 isolate overflow-hidden">
      <Image
        src={src}
        alt=""
        fill
        sizes="100vw"
        quality={60}
        className="object-cover opacity-50 grayscale"
        style={{ objectPosition: position }}
      />
      {/* Colour the photo crimson, then deepen it. */}
      <div className="absolute inset-0 bg-crimson mix-blend-color" />
      <div className="absolute inset-0 bg-crimson-800/35 mix-blend-multiply" />
      {/* Red and gold light, so the glass has colour to blur. */}
      <div className="absolute -right-40 -top-40 h-[36rem] w-[36rem] rounded-full bg-crimson/45 blur-[120px]" />
      <div className="absolute -left-40 top-1/2 h-[30rem] w-[30rem] rounded-full bg-crimson-500/25 blur-[130px]" />
      <div className="absolute -bottom-48 right-1/4 h-[28rem] w-[28rem] rounded-full bg-gold/12 blur-[130px]" />
      {/* Dark veil for readable text, heavier at the edges. */}
      <div className="absolute inset-0 bg-[radial-gradient(120%_90%_at_50%_30%,rgba(10,12,12,0.35),rgba(10,12,12,0.85))]" />
    </div>
  )
}
