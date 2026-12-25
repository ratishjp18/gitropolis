interface Props {
  size?: number;        // icon size in px
  showText?: boolean;   // show "Gitropolis" wordmark beside the icon
  className?: string;
}

export function Logo({ size = 32, showText = true, className = '' }: Props) {
  return (
    <div className={`flex items-center gap-2.5 no-select ${className}`}>
      <img
        src="/favicon.svg"
        width={size}
        height={size}
        alt="Gitropolis logo"
        draggable={false}
      />
      {showText && (
        <span
          className="font-bold tracking-tight leading-none"
          style={{ fontSize: size * 0.72 }}
        >
          <span className="text-white">Git</span>
          <span className="text-gradient">ropolis</span>
        </span>
      )}
    </div>
  );
}
