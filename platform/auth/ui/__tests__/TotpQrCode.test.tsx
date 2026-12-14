import { render, screen } from '@testing-library/react';
import { encode, renderSVG } from 'uqr';
import { describe, expect, it } from 'vitest';
import { TotpQrCode } from '../TotpQrCode';

const URI = 'otpauth://totp/PrismOS:dana%40example.test?secret=JBSWY3DPEHPK3PXP&issuer=PrismOS';

// D-15: the setup step's QR code holds exactly the modules of the URI, dark on a white quiet zone.
describe('TotpQrCode', () => {
  it('draws one dark square per dark module of the encoded URI, on white', () => {
    render(<TotpQrCode uri={URI} />);
    const svg = screen.getByRole('img', { name: 'QR code for your authenticator app' });
    const { data } = encode(URI, { ecc: 'M', border: 4 });
    const squares = svg.querySelector('path')?.getAttribute('d')?.match(/M/g)?.length;

    expect(squares).toBe(data.flat().filter(Boolean).length);
    // The same modules where uqr's own renderer puts them: a transposed code would not scan.
    const reference = renderSVG(URI, { ecc: 'M', border: 4, pixelSize: 1 }).match(/ d="([^"]+)"/)?.[1]?.replace(/,/g, ' ');
    expect(svg.querySelector('path')?.getAttribute('d')).toBe(reference);
    expect(svg.getAttribute('viewBox')).toBe(`0 0 ${data.length} ${data.length}`);
    expect(svg.querySelector('rect')).toHaveAttribute('fill', '#fff');
    // The quiet zone: the first four rows and columns are light.
    expect(data.slice(0, 4).flat().some(Boolean)).toBe(false);
    expect(data.every((row) => row.slice(0, 4).every((dark) => !dark))).toBe(true);
  });
});
