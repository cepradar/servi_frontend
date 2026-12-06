import React, { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import AdminSidebar from './SideBar';
import AdminNavbar  from './NavBar';
import Modal        from './common/Modal';
import Spinner      from './ui/Spinner';
import { useLocation, useNavigate }   from 'react-router-dom';
import { usePermissions } from '../context/PermissionsContext';
import { useCompanyInfo } from '../hooks/useCompanyInfo';
import { useMobile }      from '../hooks/useMobile';
import authService        from '../api/services/authService';

// ── Lazy loading — cada módulo se carga solo cuando se necesita ───────────────
const CrudManager          = lazy(() => import('./CrudManager'));
const UserManager          = lazy(() => import('./UserManager'));
const AuditModule          = lazy(() => import('./AuditModule'));
const SalesModule          = lazy(() => import('./SalesModule'));
const ClientManager        = lazy(() => import('./ClientManager'));
const IngresoElectrodomestico = lazy(() => import('./IngresoElectrodomestico'));
const OrdenServicio        = lazy(() => import('./OrdenServicio'));
const FacturasModule       = lazy(() => import('./FacturasModule'));
const ConfigDashboard      = lazy(() => import('./ConfigDashboard'));
const ServicioManager      = lazy(() => import('./ServicioManager'));
const LazyHomeDashboard     = lazy(() => import('./HomeDashboard'));
const EcommerceModule       = lazy(() => import('./EcommerceModule'));
const CartPage              = lazy(() => import('./catalog/CartPage'));

function ModuleSpinner() {
  return (
    <div className="flex items-center justify-center h-48">
      <Spinner size="lg" />
    </div>
  );
}

function Dashboard({ cartView = false }) {
  const location = useLocation();
  const [activeModule, setActiveModule]               = useState(() => (
    cartView || new URLSearchParams(location.search).get('module') === 'ecommerce'
      ? 'ecommerce'
      : location.state?.activeModule || 'home'
  ));
  const [activeInventoryView, setActiveInventoryView] = useState('products');
  const [showModal, setShowModal]                     = useState(false);
  const [modalMessage, setModalMessage]               = useState('');
  const [modalAction, setModalAction]                 = useState(() => () => {});
  const [isSidebarExpanded, setIsSidebarExpanded]     = useState(true);
  const [userRole, setUserRole]                       = useState(() => localStorage.getItem('userRole'));
  const [userName, setUserName]                       = useState(null);
  const [hasActiveForm, setHasActiveForm]             = useState(false);
  

  const { permissions, loading: permissionsLoading } = usePermissions();
  const { companyInfo, logoUrl: companyLogoUrl } = useCompanyInfo('logo');
  const { isMobile, isTablet }                   = useMobile();

  const sidebarRef = useRef(null);
  const navigate   = useNavigate();

  // En móvil el sidebar empieza cerrado
  useEffect(() => {
    if (isMobile) setIsSidebarExpanded(false);
  }, [isMobile]);

  // ── Leer credenciales del localStorage ──────────────────────────────────
  useEffect(() => {
    const role = localStorage.getItem('userRole');
    const storedFullName = localStorage.getItem('fullName');
    const storedNameParts = [
      localStorage.getItem('firstName'),
      localStorage.getItem('lastName'),
    ].filter(Boolean).join(' ').trim();
    const displayName = storedFullName || storedNameParts || localStorage.getItem('displayName');

    if (role) setUserRole(role);
    if (displayName) setUserName(displayName);
  }, [navigate]);

  useEffect(() => {
    const token = localStorage.getItem('authToken');
    if (!token) return;

    const loadCurrentUser = async () => {
      try {
        const { data } = await authService.getCurrentUser();
        const resolvedName =
          data?.fullName ||
          [data?.firstName, data?.lastName].filter(Boolean).join(' ').trim();

        if (data?.username) localStorage.setItem('username', data.username);
        localStorage.setItem('displayName', resolvedName || '');
        localStorage.setItem('fullName', data?.fullName || resolvedName || '');
        localStorage.setItem('firstName', data?.firstName || '');
        localStorage.setItem('lastName', data?.lastName || '');

        if (resolvedName) {
          setUserName(resolvedName);
        }
      } catch {
        // Mantener el nombre almacenado localmente si no se puede refrescar.
      }
    };

    loadCurrentUser();
  }, []);

  // ── Permisos mínimos por módulo ──────────────────────────────────────────
  const MODULE_MIN_PERMISSION = useMemo(() => ({
    users:            'users.read',
    inventory:        'inventory.read',
    clients:          'clients.read',
    sales:            'sales.read',
    ecommerce:        'ecommerce.read',
    'ordenes-servicio': 'orders.read',
    invoices:         'invoices.read',
    audit:            'audit.read',
    settings:         'config.roles.read',
  }), []);

  useEffect(() => {
    if (permissionsLoading) return;
    const required = MODULE_MIN_PERMISSION[activeModule];
    if (!required) return;
    if (!permissions.includes(required)) {
      // Settings es accesible con cualquier permiso config.* o reports.*
      if (activeModule === 'settings' && permissions.some((p) => p.startsWith('config.') || p.startsWith('reports.'))) return;
      setActiveModule('home');
    }
  }, [permissions, permissionsLoading, activeModule, MODULE_MIN_PERMISSION]);

  // ── Ancho del sidebar (solo tablet/desktop) ─────────────────────────────
  const sidebarWidth = useMemo(() => {
    if (isMobile) return 0;
    if (isTablet) return isSidebarExpanded ? 200 : 52;
    return isSidebarExpanded ? 196 : 52;
  }, [isMobile, isTablet, isSidebarExpanded]);

  // ── Handlers ────────────────────────────────────────────────────────────
  const toggleSidebar = useCallback(() => setIsSidebarExpanded((v) => !v), []);

  const executeModuleChange = useCallback((module) => {
    setActiveModule(module);
    if (location.pathname === '/carrito' && module !== 'logout') {
      navigate(module === 'ecommerce' ? '/dashboard?module=ecommerce' : '/dashboard',
        { state: { activeModule: module } });
    }
    if (module === 'logout') {
      setShowModal(true);
      setModalMessage('¿Estás seguro de que quieres cerrar sesión?');
      setModalAction(() => () => {
        localStorage.clear();
        window.dispatchEvent(new Event('auth-session-changed'));
        navigate('/login');
        setShowModal(false);
      });
    } else if (module === 'inventory') {
      setActiveInventoryView('products');
    }
  }, [location.pathname, navigate]);

  const handleModuleChange = useCallback((module) => {
    if (hasActiveForm && module !== activeModule) {
      setShowModal(true);
      setModalMessage('Tienes cambios sin guardar. ¿Estás seguro de que quieres salir?');
      setModalAction(() => () => {
        executeModuleChange(module);
        setHasActiveForm(false);
        setShowModal(false);
      });
      return;
    }
    executeModuleChange(module);
  }, [hasActiveForm, activeModule, executeModuleChange]);

  // ── Renderizado del módulo activo ────────────────────────────────────────
  const renderContent = useCallback(() => {
    switch (activeModule) {
      case 'home':
        if (userRole === 'CLIENTE') {
          return (
            <section className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">SERVIPRADA</p>
              <h1 className="mt-2 text-2xl font-semibold text-slate-900">Bienvenido a tu espacio de cliente</h1>
              <p className="mt-3 text-sm leading-6 text-slate-600">
                {permissions.includes('ecommerce.read')
                  ? 'Desde Ecommerce puedes explorar productos, continuar tu carrito y consultar únicamente tus compras.'
                  : 'Tu cuenta no tiene acceso a Ecommerce. Solicita al administrador que active ese permiso para tu rol.'}
              </p>
              {permissions.includes('ecommerce.read') && (
                <button
                  type="button"
                  onClick={() => handleModuleChange('ecommerce')}
                  className="mt-6 rounded-full bg-slate-900 px-5 py-3 text-sm font-semibold text-white"
                >
                  Ir a Ecommerce
                </button>
              )}
            </section>
          );
        }
        return (
          <div className="flex items-center justify-center h-full">
            <div className="w-full">
              {/* Home dashboard wrapper: cargará el dashboard según rol */}
              <React.Suspense fallback={<ModuleSpinner />}>
                <LazyHomeDashboard />
              </React.Suspense>
            </div>
          </div>
        );
      case 'inventory':
        return (
          <div className="flex flex-col h-full">
            {/* Pestañas Productos / Servicios */}
            <div className="flex gap-1 px-4 pt-4 bg-white border-b border-gray-200">
              <button
                onClick={() => setActiveInventoryView('products')}
                className={`px-4 py-2 text-sm font-medium rounded-t-md border-b-2 transition-colors ${
                  activeInventoryView !== 'services'
                    ? 'border-blue-600 text-blue-600 bg-blue-50'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                }`}
              >
                Productos
              </button>
              {permissions.includes('services.read') && (
                <button
                  onClick={() => setActiveInventoryView('services')}
                  className={`px-4 py-2 text-sm font-medium rounded-t-md border-b-2 transition-colors ${
                    activeInventoryView === 'services'
                      ? 'border-blue-600 text-blue-600 bg-blue-50'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  Servicios
                </button>
              )}
            </div>
            {/* Contenido de la pestaña activa */}
            {activeInventoryView === 'services' ? (
              <Suspense fallback={<ModuleSpinner />}>
                <ServicioManager />
              </Suspense>
            ) : (
              <Suspense fallback={<ModuleSpinner />}>
                <CrudManager
                  resourceType="products"
                  userRole={userRole}
                  onFormStateChange={setHasActiveForm}
                />
              </Suspense>
            )}
          </div>
        );
      case 'users':
        return <Suspense fallback={<ModuleSpinner />}><UserManager /></Suspense>;
      case 'audit':
        return <Suspense fallback={<ModuleSpinner />}><AuditModule /></Suspense>;
      case 'sales':
        return <Suspense fallback={<ModuleSpinner />}><SalesModule /></Suspense>;
      case 'clients':
        return <Suspense fallback={<ModuleSpinner />}><ClientManager /></Suspense>;
      case 'settings':
        return <Suspense fallback={<ModuleSpinner />}><ConfigDashboard /></Suspense>;
      case 'ordenes-servicio':
        return <Suspense fallback={<ModuleSpinner />}><OrdenServicio /></Suspense>;
      case 'ingresos':
        return <Suspense fallback={<ModuleSpinner />}><IngresoElectrodomestico /></Suspense>;
      case 'invoices':
        return <Suspense fallback={<ModuleSpinner />}><FacturasModule /></Suspense>;
      case 'ecommerce':
        return permissions.includes('ecommerce.read')
          ? <Suspense fallback={<ModuleSpinner />}>{cartView ? <CartPage embedded /> : <EcommerceModule />}</Suspense>
          : null;
      default:
        return null;
    }
  }, [activeModule, activeInventoryView, userRole, companyLogoUrl, companyInfo, permissions, handleModuleChange, cartView]);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Sidebar / Drawer */}
      <AdminSidebar
        sidebarRef={sidebarRef}
        onModuleChange={handleModuleChange}
        isExpanded={isSidebarExpanded}
        toggleSidebar={toggleSidebar}
        activeModule={activeModule}
        userRole={userRole}
        userName={userName}
        permissions={permissions}
      />

      {/* Navbar fijo — en móvil ocupa todo el ancho; en desktop deja espacio al sidebar */}
      <div
        style={{
          position: 'fixed',
          top: 0,
          left: isMobile ? 0 : sidebarWidth,
          right: 0,
          height: 64,
          zIndex: 40,
          transition: 'left 0.25s ease',
        }}
      >
        <AdminNavbar
          activeModule={activeModule}
          onHomeClick={() => handleModuleChange('home')}
          companyName={companyInfo?.razonSocial}
          userName={userName}
          userRole={userRole}
          onMenuToggle={toggleSidebar}
        />
      </div>

      {/* Contenido principal */}
      <main
        className="flex flex-col bg-gray-50"
        style={{
          marginTop: 64,
          marginLeft: isMobile ? 0 : sidebarWidth,
          minHeight: 'calc(100vh - 64px)',
          transition: 'margin-left 0.25s ease',
        }}
      >
        <div className="p-3 sm:p-5 md:p-8 flex-1">
          {renderContent()}
        </div>
      </main>

      {/* Modal de confirmación */}
      {showModal && (
        <Modal
          message={modalMessage}
          onConfirm={modalAction}
          onCancel={() => {
            setShowModal(false);
          }}
        />
      )}
    </div>
  );
}

export default Dashboard;
