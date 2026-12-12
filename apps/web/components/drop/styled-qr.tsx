'use client';

import { useEffect, useRef } from 'react';

export default function StyledQR({ value, size = 208 }: { value: string; size?: number }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!value) return;

    let cancelled = false;

    void import('qr-code-styling').then(({ default: QRCodeStyling }) => {
      if (cancelled || !ref.current) return;

      const qr = new QRCodeStyling({
        type: 'svg',
        width: size,
        height: size,
        data: value,
        margin: 0,
        qrOptions: { errorCorrectionLevel: 'M' },
        dotsOptions: { color: '#173fae', type: 'square' },
        cornersSquareOptions: { color: '#173fae', type: 'square' },
        cornersDotOptions: { color: '#173fae', type: 'square' },
        backgroundOptions: { color: '#ffffff' },
      });

      ref.current.replaceChildren();
      qr.append(ref.current);
    });

    return () => {
      cancelled = true;
    };
  }, [value, size]);

  return (
    <div
      ref={ref}
      className="overflow-hidden rounded-[1.1rem] bg-white"
      style={{ width: size, height: size }}
    />
  );
}
