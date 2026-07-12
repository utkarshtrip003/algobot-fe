// The brand mark. Uses the yellow-tile variant: the app's surfaces are near-black, and the
// black-tile variant (#141414 on a #151a23 surface) would all but disappear.
export function Logo({ size = 30, className = "" }: { size?: number; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/brand/icon-yellow.svg"
      alt=""
      width={size}
      height={size}
      className={`flex-shrink-0 ${className}`}
      style={{ borderRadius: size * 0.225 }}   // matches the mark's own 115/512 corner radius
    />
  );
}

export function Wordmark({ className = "" }: { className?: string }) {
  return <span className={`font-bold tracking-tight text-text-primary ${className}`}>TradePilot</span>;
}
