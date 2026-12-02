import { useState } from 'react';
import { useAuth } from '../auth.jsx';
import Avatar from './Avatar.jsx';

const SIZE = 256;

async function toSquare(file) {
  const image = await createImageBitmap(file);
  const side = Math.min(image.width, image.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const context = canvas.getContext('2d');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, SIZE, SIZE);
  context.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, SIZE, SIZE);
  return canvas.toDataURL('image/jpeg', 0.8);
}

export default function PhotoUpload() {
  const { user, updateAvatar } = useAuth();
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);

  async function save(getAvatar, text) {
    setBusy(true);
    setMessage(null);
    try {
      await updateAvatar(await getAvatar());
      setMessage({ kind: 'success', text });
    } catch (err) {
      setMessage({ kind: 'error', text: err.name === 'InvalidStateError' ? 'That file is not a readable image.' : err.message });
    } finally {
      setBusy(false);
    }
  }

  function pick(e) {
    const file = e.target.files[0];
    e.target.value = '';
    if (file) save(() => toSquare(file), 'Photo saved.');
  }

  return (
    <section className="card stack">
      <h2>Profile Photo</h2>
      <div className="profile-head">
        <Avatar name={user.fullName} src={user.avatar} large />
        <div className="row-actions">
          <label className="btn btn-primary file-btn">
            {busy ? 'Saving…' : 'Upload Photo'}
            <input className="sr-only" type="file" accept="image/png,image/jpeg,image/webp" onChange={pick} disabled={busy} />
          </label>
          {user.avatar && (
            <button type="button" className="btn btn-secondary" disabled={busy}
              onClick={() => save(() => null, 'Photo removed.')}>Remove Photo</button>
          )}
        </div>
      </div>
      <p className="muted">PNG, JPG or WEBP. The photo is cropped to a square.</p>
      {message && <p className={message.kind} role="status">{message.text}</p>}
    </section>
  );
}
