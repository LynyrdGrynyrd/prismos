import { encode } from 'uqr';

/**
 * An otpauth:// URI as a QR code for an authenticator app to scan (D-15). Dark on white in either
 * theme, with the 4-module quiet zone the QR code standard asks for, drawn as one SVG path.
 */
export function TotpQrCode({ uri }: { uri: string }) {
  const { data } = encode(uri, { ecc: 'M', border: 4 });
  const size = data.length;
  let path = '';
  data.forEach((row, y) =>
    row.forEach((dark, x) => {
      if (dark) path += `M${x} ${y}h1v1h-1z`;
    }),
  );
  return (
    <svg
      role="img"
      aria-label="QR code for your authenticator app"
      viewBox={`0 0 ${size} ${size}`}
      shapeRendering="crispEdges"
      className="h-44 w-44 rounded-md"
    >
      <rect width={size} height={size} fill="#fff" />
      <path d={path} fill="#000" />
    </svg>
  );
}
