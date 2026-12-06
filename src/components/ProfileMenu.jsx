import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import axiosClient from '../api/axiosClient';
import { useToast } from './ui/Toast';

function ProfileMenu({ userName }) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [isOpen, setIsOpen] = useState(false);
  const [displayName, setDisplayName] = useState(() =>
    userName ||
    localStorage.getItem('fullName') ||
    [localStorage.getItem('firstName'), localStorage.getItem('lastName')].filter(Boolean).join(' ').trim() ||
    localStorage.getItem('displayName')
  );
  const [profilePicture, setProfilePicture] = useState(() => {
    const username = localStorage.getItem('username');
    if (!username) return null;
    return localStorage.getItem(`profilePicture:${username}`);
  });
  const [loading, setLoading] = useState(() => {
    const username = localStorage.getItem('username');
    if (!username) return false;
    return !localStorage.getItem(`profilePicture:${username}`);
  });
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [passwordError, setPasswordError] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const menuRef = useRef(null);
  const lastUsernameRef = useRef(null);

  useEffect(() => {
    const resolvedName =
      userName ||
      localStorage.getItem('fullName') ||
      [localStorage.getItem('firstName'), localStorage.getItem('lastName')].filter(Boolean).join(' ').trim() ||
      localStorage.getItem('displayName');
    setDisplayName(resolvedName);
  }, [userName]);

  useEffect(() => {
    const loadProfilePicture = async () => {
      try {
        const username = localStorage.getItem('username');
        if (!username) { setLoading(false); return; }

        if (lastUsernameRef.current !== username) {
          lastUsernameRef.current = username;
          setProfilePicture(null);
          setLoading(true);
        }

        const response = await axiosClient.get(
  `/auth/profile-picture/${encodeURIComponent(username)}?t=${Date.now()}`,
  {
    responseType: 'arraybuffer',
    timeout: 8000,
    silent: true,
    headers: {
      'Cache-Control': 'no-cache',
      Pragma: 'no-cache',
    },
  }
);

if (response.data?.byteLength > 0) {
  const base64 = btoa(
    new Uint8Array(response.data)
      .reduce((d, b) => d + String.fromCharCode(b), '')
  );

  const imageUrl = `data:image/jpeg;base64,${base64}`;
  setProfilePicture(imageUrl);
}

        if (response.data?.byteLength > 0) {
          const base64 = btoa(
            new Uint8Array(response.data).reduce((d, b) => d + String.fromCharCode(b), '')
          );
          const imageUrl = `data:image/jpeg;base64,${base64}`;
          setProfilePicture(imageUrl);
        }
      } catch {
        // Sin foto — usar placeholder
      } finally {
        setLoading(false);
      }
    };
    loadProfilePicture();
  }, [userName]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) setIsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = () => {
    localStorage.clear();
    toast.info('Sesión cerrada.');
    navigate('/login');
  };

  const openPasswordModal = () => {
    setIsOpen(false);
    const token = localStorage.getItem('authToken');
    if (!token) { navigate('/login'); return; }
    setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    setPasswordError('');
    setShowPasswordModal(true);
  };

  const handlePasswordSubmit = async (event) => {
    event.preventDefault();
    const { currentPassword, newPassword, confirmPassword } = passwordForm;
    if (!currentPassword) { setPasswordError('Introduce tu contraseña actual.'); return; }
    if (newPassword.length < 8) { setPasswordError('La nueva contraseña debe tener al menos 8 caracteres.'); return; }
    if (newPassword !== confirmPassword) { setPasswordError('Las contraseñas no coinciden.'); return; }

    setSavingPassword(true);
    setPasswordError('');
    try {
      const response = await axiosClient.post('/auth/change-password', { currentPassword, newPassword });
      toast.success(response.data?.message || 'Contraseña actualizada.');
      setShowPasswordModal(false);
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (error) {
      const data = error.response?.data;
      setPasswordError(
        (typeof data === 'string' ? data : data?.message || data?.error) ||
        'Error al cambiar la contraseña.'
      );
    } finally {
      setSavingPassword(false);
    }
  };

  const handlePasswordFieldChange = (field) => (event) =>
    setPasswordForm((prev) => ({ ...prev, [field]: event.target.value }));

  const handleProfilePictureUpdate = async (event) => {
    setIsOpen(false);
    const token = localStorage.getItem('authToken');
    if (!token) { navigate('/login'); return; }

    const originalFile = event.target.files[0];
if (!originalFile) return;

let file;
try {
  file = await compressImage(originalFile, 1600, 0.8);
} catch {
  toast.error('No fue posible procesar la imagen.');
  return;
}
    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await axiosClient.post('/auth/update-profile-picture', formData);
      toast.success(response.data.message || 'Foto actualizada.');
      const username = localStorage.getItem('username');
      if (username) {
        const picResponse = await axiosClient.get(
  `/auth/profile-picture/${encodeURIComponent(username)}?t=${Date.now()}`,
  {
    responseType: 'arraybuffer',
    timeout: 8000,
    silent: true,
    headers: {
      'Cache-Control': 'no-cache',
      Pragma: 'no-cache',
    },
  }
);

if (picResponse.data?.byteLength > 0) {
  const base64 = btoa(
    new Uint8Array(picResponse.data)
      .reduce((d, b) => d + String.fromCharCode(b), '')
  );

  const imageUrl = `data:image/jpeg;base64,${base64}`;

  setProfilePicture(imageUrl);
}
      }
    } catch {
      toast.error('Error al actualizar la foto de perfil.');
    }
  };

  const compressImage = (file, maxWidth = 1600, quality = 0.8) =>
  new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('El archivo no es una imagen'));
      return;
    }

    const image = new Image();
    const objectUrl = URL.createObjectURL(file);

    image.onload = () => {
      URL.revokeObjectURL(objectUrl);

      const scale = Math.min(1, maxWidth / image.width);
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(image.width * scale);
      canvas.height = Math.round(image.height * scale);

      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);

      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error('No se pudo comprimir la imagen'));
            return;
          }

          resolve(
            new File([blob], 'profile-picture.jpg', {
              type: 'image/jpeg',
            })
          );
        },
        'image/jpeg',
        quality
      );
    };

    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('No se pudo leer la imagen'));
    };

    image.src = objectUrl;
  });

  // Avatar placeholder como data URL (SVG)
  const defaultProfilePicture = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="%23999"><circle cx="12" cy="8" r="4"/><path d="M12 14c-6 0-8 3-8 3v3h16v-3s-2-3-8-3z"/></svg>';

  return (
    <div className="relative inline-block text-left" ref={menuRef}>
      <div>
        <button
          type="button"
          className="flex items-center justify-center h-10 w-10 rounded-full bg-gray-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-100 focus:ring-blue-500 transition-transform duration-200 transform hover:scale-105"
          onClick={() => setIsOpen(!isOpen)}
        >
          <img
            src={loading ? defaultProfilePicture : (profilePicture || defaultProfilePicture)}
            alt="Profile"
            className="h-full w-full object-cover rounded-full"
          />
        </button>
      </div>

      {isOpen && (
        <div className="origin-top-right absolute right-0 mt-2 w-56 rounded-md shadow-lg bg-white ring-1 ring-black ring-opacity-5 divide-y divide-gray-100 focus:outline-none z-50 animate-fade-in-down" role="menu" aria-orientation="vertical" aria-labelledby="options-menu">
          {/* Nuevo div para el texto de bienvenida */}
          <div className="p-4 text-sm font-medium text-gray-900 border-b border-gray-200" role="none">
            Bienvenido, {displayName || 'Usuario'}
          </div>
          <div className="py-1" role="none">
            <button
              onClick={openPasswordModal}
              className="text-gray-700 block w-full text-left px-4 py-2 text-sm hover:bg-gray-100"
              role="menuitem"
            >
              Cambiar Contraseña
            </button>
            <label
              className="text-gray-700 block w-full text-left px-4 py-2 text-sm hover:bg-gray-100 cursor-pointer"
              role="menuitem"
            >
              Actualizar Foto de Perfil
              <input
                type="file"
                onChange={handleProfilePictureUpdate}
                className="hidden"
              />
            </label>
          </div>
          <div className="py-1" role="none">
            <button
              onClick={handleLogout}
              className="text-gray-700 block w-full text-left px-4 py-2 text-sm hover:bg-gray-100"
              role="menuitem"
            >
              Cerrar Sesión
            </button>
          </div>
        </div>
      )}

      {showPasswordModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50">
          <form
            onSubmit={handlePasswordSubmit}
            className="w-full max-w-sm rounded-lg bg-white p-6 shadow-xl space-y-3"
            role="dialog"
            aria-modal="true"
            aria-label="Cambiar contraseña"
          >
            <h2 className="text-lg font-semibold text-gray-900">Cambiar contraseña</h2>
            <input
              type="password"
              autoComplete="current-password"
              placeholder="Contraseña actual"
              aria-label="Contraseña actual"
              value={passwordForm.currentPassword}
              onChange={handlePasswordFieldChange('currentPassword')}
              className="w-full rounded border border-gray-300 px-3 py-2 text-sm"
            />
            <input
              type="password"
              autoComplete="new-password"
              placeholder="Nueva contraseña (mín. 8 caracteres)"
              aria-label="Nueva contraseña"
              value={passwordForm.newPassword}
              onChange={handlePasswordFieldChange('newPassword')}
              className="w-full rounded border border-gray-300 px-3 py-2 text-sm"
            />
            <input
              type="password"
              autoComplete="new-password"
              placeholder="Confirmar nueva contraseña"
              aria-label="Confirmar nueva contraseña"
              value={passwordForm.confirmPassword}
              onChange={handlePasswordFieldChange('confirmPassword')}
              className="w-full rounded border border-gray-300 px-3 py-2 text-sm"
            />
            {passwordError && <p role="alert" className="text-sm text-red-600">{passwordError}</p>}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowPasswordModal(false)}
                className="rounded px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={savingPassword}
                className="rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {savingPassword ? 'Guardando...' : 'Guardar'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default ProfileMenu;