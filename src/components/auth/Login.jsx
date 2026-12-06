import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import axiosClient from '../../api/axiosClient';
import { usePermissions } from '../../context/PermissionsContext';
import { useSedes } from '../../context/SedesContext';
import { useCompanyInfo } from '../../hooks/useCompanyInfo';

const PHOTOS = [
  { src: '/images/login/SERVIPRADA.jpg', alt: 'Técnico revisando una tarjeta electrónica sobre una lavadora abierta', position: 'center 30%' },
  { src: '/images/login/tecnico-lavadora.jpg', alt: 'Técnica midiendo una placa electrónica con un multímetro', position: 'center 35%' },
  { src: '/images/login/board-soldering.jpg', alt: 'Técnico soldando una tarjeta electrónica', position: 'center 70%' },
];

function LoginPhoto({ photo, className }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <div className={`${className} bg-slate-800`} aria-hidden="true" />;
  return (
    <img
      src={photo.src}
      alt={photo.alt}
      loading="eager"
      decoding="async"
      onError={() => setFailed(true)}
      style={{ objectPosition: photo.position }}
      className={`${className} w-full h-full object-cover rounded-sm`}
    />
  );
}

function Login() {
  const [showPassword, setShowPassword] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [loginStatus, setLoginStatus] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();
  const { reload: reloadPermissions } = usePermissions();
  const { reload: reloadSedes }       = useSedes();
  const { companyInfo, logoUrl: companyLogo2Url } = useCompanyInfo('logo2');

  const companyName = companyInfo?.razonSocial || '';

  const handleLogin = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setMessage('');
    setLoginStatus(null);

    if (!username || !password) {
      setMessage('Por favor, completa todos los campos.');
      setLoginStatus('error');
      setIsLoading(false);
      return;
    }

    try {
      const response = await axiosClient.post('/auth/login', { username, password });
      const {
        token,
        role,
        username: serverUsername,
        displayName,
        fullName,
        firstName,
        lastName,
        name,
      } = response.data;
      const resolvedName = fullName || [firstName, lastName].filter(Boolean).join(' ').trim();
      localStorage.setItem('authToken', token);
      localStorage.setItem('userRole', role);
      localStorage.setItem('username', serverUsername || username.toUpperCase());
      localStorage.setItem('displayName', resolvedName || displayName || name || '');
      localStorage.setItem('fullName', fullName || resolvedName || '');
      localStorage.setItem('firstName', firstName || '');
      localStorage.setItem('lastName', lastName || '');
      await reloadPermissions();
      await reloadSedes();
      setMessage(`Bienvenido, ${resolvedName || displayName || name || 'Usuario'}`);
      setLoginStatus('success');
      navigate(
        role?.toUpperCase() === 'CLIENTE' || (
          location.state?.from?.pathname === '/dashboard'
          && location.state?.from?.search === '?module=ecommerce'
        )
          ? '/dashboard?module=ecommerce'
          : '/dashboard',
        { replace: true }
      );
    } catch (error) {
      const errorMessage = error.response?.data?.message || 'Credenciales incorrectas';
      setMessage(errorMessage);
      setLoginStatus('error');
    } finally {
      setIsLoading(false);
    }
  };

  const [logoFailed, setLogoFailed] = useState(false);
  const inputClass = 'w-full border border-slate-300/80 rounded-xl px-4 py-3 text-slate-900 bg-white/90 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all';
  const brandName = companyName || 'SERVIPRADA';

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-100 via-blue-50 to-slate-200 p-0 sm:p-4 md:p-8">
      <div className="relative w-full max-w-6xl md:min-h-[680px] flex sm:rounded-3xl overflow-hidden border border-white/20 bg-slate-900 shadow-[0_20px_50px_rgba(8,_112,_184,_0.07)] md:shadow-[0_20px_50px_rgba(8,_112,_184,_0.18)]">
        {/* Collage: solo en md+ */}
        <aside className="hidden md:block relative md:w-[58%] overflow-hidden rounded-l-3xl bg-slate-900">
          <div className="absolute inset-0 grid grid-cols-5 grid-rows-2 gap-1.5 p-1.5">
            <LoginPhoto photo={PHOTOS[0]} className="col-span-3 row-span-2 rounded-tl-[1.35rem] rounded-bl-[1.35rem]" />
            <LoginPhoto photo={PHOTOS[1]} className="col-span-2" />
            <LoginPhoto photo={PHOTOS[2]} className="col-span-2" />
          </div>
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent pointer-events-none" aria-hidden="true" />
          <div className="absolute left-0 bottom-0 p-8 lg:p-12 pr-24 lg:pr-32 text-white">
            <p className="inline-block rounded-full bg-blue-600/90 px-3 py-1 text-xs font-semibold uppercase tracking-wide">
              Mantenimiento y soporte técnico
            </p>
            <h2 className="mt-3 text-3xl lg:text-4xl font-bold leading-tight max-w-md drop-shadow">
              Soluciones técnicas, confianza y calidad
            </h2>
            <p className="mt-2 text-sm lg:text-base text-slate-100 max-w-md">
              Gestiona tus servicios, reparaciones y mantenimiento desde un solo lugar.
            </p>
          </div>
        </aside>

        {/* Formulario: capa de vidrio que se superpone al collage */}
        <main className="relative z-10 flex-1 md:w-[42%] md:-ml-12 lg:-ml-16 flex items-center justify-center px-6 py-10 sm:px-10 bg-white/95 backdrop-blur-xl md:rounded-l-3xl md:shadow-[inset_1px_0_0_rgba(255,255,255,0.9),-12px_0_32px_-12px_rgba(15,23,42,0.25)]">
          <form onSubmit={handleLogin} className="w-full max-w-md" aria-describedby={message ? 'login-message' : undefined}>
            <div className="flex flex-col items-center text-center mb-8">
              <h1 className="m-0 w-full">
                {logoFailed ? (
                  <span className="block text-4xl sm:text-5xl font-extrabold italic tracking-tight text-blue-700">{brandName}</span>
                ) : (
                  <img
                    src={companyLogo2Url || '/sp-logo.png'}
                    alt={brandName}
                    onError={() => setLogoFailed(true)}
                    className="w-full h-auto object-contain mix-blend-multiply"
                  />
                )}
              </h1>
              <p className="mt-6 text-xs font-bold uppercase tracking-widest text-blue-700">Bienvenido</p>
              <h2 className="mt-1 text-2xl font-bold text-slate-900">Iniciar sesión</h2>
              <p className="mt-1 text-sm text-slate-700">Ingresa tus credenciales para acceder al sistema.</p>
            </div>

            {message && (
              <p
                id="login-message"
                role={loginStatus === 'error' ? 'alert' : 'status'}
                className={`mb-6 rounded-xl border px-4 py-3 text-sm font-medium ${loginStatus === 'success' ? 'border-green-200 bg-green-50 text-green-800' : 'border-red-200 bg-red-50 text-red-800'}`}
              >
                {message}
              </p>
            )}

            <div className="mb-5">
              <label className="block text-slate-700 text-sm font-semibold mb-2" htmlFor="username">
                Usuario
              </label>
              <input
                id="username"
                type="text"
                autoComplete="username"
                placeholder="Ingresa tu nombre de usuario"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className={inputClass}
                required
              />
            </div>

            <div className="mb-6">
              <label className="block text-slate-700 text-sm font-semibold mb-2" htmlFor="password">
                Contraseña
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={`${inputClass} pr-20`}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-pressed={showPassword}
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  className="absolute inset-y-0 right-0 px-4 text-sm font-semibold text-blue-700 hover:text-blue-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-r-xl"
                >
                  {showPassword ? 'Ocultar' : 'Mostrar'}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              aria-busy={isLoading}
              className="w-full bg-gradient-to-r from-blue-700 to-blue-500 text-white font-semibold py-3 px-4 rounded-xl shadow-lg shadow-blue-600/25 hover:shadow-xl hover:scale-[1.02] active:scale-[0.98] motion-reduce:transform-none focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-blue-600 transition-transform disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:scale-100"
            >
              {isLoading ? (
                <span className="flex items-center justify-center">
                  <svg className="animate-spin motion-reduce:animate-none h-5 w-5 mr-3 text-white" viewBox="0 0 24 24" aria-hidden="true">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Cargando...
                </span>
              ) : (
                'Iniciar Sesión'
              )}
            </button>
            <p className="mt-8 text-center text-slate-500 text-xs">
              &copy; 2022 {brandName}. Todos los derechos reservados.
            </p>
          </form>
        </main>
      </div>
    </div>
  );
}

export default Login;