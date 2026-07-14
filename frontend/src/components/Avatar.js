import React from 'react';

// Renders a profile picture if available, otherwise initials in a colored circle.
// Wrapped in React.memo so the clock ticker in EmployeeDashboard doesn't re-render it every second.
const Avatar = React.memo(function Avatar({ src, name, size = 40, onClick, className = '', style = {} }) {
  const initials = (name || '')
    .split(' ')
    .filter(Boolean)
    .map(n => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) || '?';

  const baseStyle = {
    width: size,
    height: size,
    borderRadius: '50%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontWeight: 700,
    fontSize: size * 0.4,
    flexShrink: 0,
    overflow: 'hidden',
    cursor: onClick ? 'pointer' : 'default',
    ...style,
  };

  if (src) {
    return (
      <div className={className} style={{ ...baseStyle, background: 'var(--surface)' }} onClick={onClick}>
        <img src={src} alt={name || 'avatar'} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      </div>
    );
  }

  return (
    <div
      className={className}
      style={{ ...baseStyle, background: 'var(--primary)', color: '#fff' }}
      onClick={onClick}
    >
      {initials}
    </div>
  );
});

export default Avatar;

// Resizes/compresses an image File into a base64 JPEG data URL suitable for storage.
export function fileToCompressedDataUrl(file, maxDim = 300, quality = 0.8) {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) { reject(new Error('Please select an image file.')); return; }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) { height = Math.round(height * (maxDim / width)); width = maxDim; }
          else { width = Math.round(width * (maxDim / height)); height = maxDim; }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width; canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => reject(new Error('Could not load image.'));
      img.src = reader.result;
    };
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.readAsDataURL(file);
  });
}
