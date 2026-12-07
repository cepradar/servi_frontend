import { useEffect, useState } from 'react';
import api from './utils/axiosConfig';

const EMPTY_CONFIG = {
  host: '', port: 587, username: '', password: '', senderEmail: '', senderName: '',
  startTls: true, passwordConfigured: false, configured: false,
};

const EMPTY_TASK = {
  name: '', taskType: 'WARRANTY_NOTICE', frequency: 'DAILY', sendTime: '08:00',
  dayOfWeek: 1, dayOfMonth: 1, codigoSede: '', daysBeforeWarranty: 7,
  subject: '', message: '', recipientRoles: [], recipientUsernames: [], enabled: true,
};

const inputClass = 'mt-1 h-10 w-full rounded border border-gray-300 bg-white px-3 text-sm text-gray-800 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 disabled:bg-gray-100';
const labelClass = 'block text-sm font-medium text-gray-700';

export default function EmailMasivoManager({ canWrite }) {
  const [config, setConfig] = useState(EMPTY_CONFIG);
  const [tasks, setTasks] = useState([]);
  const [options, setOptions] = useState({ users: [], roles: [], sedes: [] });
  const [taskForm, setTaskForm] = useState(EMPTY_TASK);
  const [editingId, setEditingId] = useState(null);
  const [testEmail, setTestEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);

  const refresh = async () => {
    try {
      const [configResponse, tasksResponse, optionsResponse] = await Promise.all([
        api.get('/api/correo/configuracion'),
        api.get('/api/correo/tareas'),
        api.get('/api/correo/opciones'),
      ]);
      const loadedConfig = { ...EMPTY_CONFIG, ...configResponse.data, password: '' };
      setConfig(loadedConfig);
      setTasks(Array.isArray(tasksResponse.data) ? tasksResponse.data : []);
      setOptions(optionsResponse.data || { users: [], roles: [], sedes: [] });
      setTestEmail((current) => current || loadedConfig.senderEmail || '');
    } catch (error) {
      setNotice({ type: 'error', text: error.response?.data?.message || 'No se pudo cargar la configuración de correo.' });
    }
  };

  useEffect(() => { refresh(); }, []);

  const updateConfig = (event) => {
    const { name, value, type, checked } = event.target;
    setConfig((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value }));
  };

  const updateTask = (event) => {
    const { name, value, type, checked } = event.target;
    setTaskForm((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value }));
  };

  const updateRecipients = (event) => {
    const selected = Array.from(event.target.selectedOptions, (option) => option.value);
    setTaskForm((current) => ({ ...current, [event.target.name]: selected }));
  };

  const showError = (error, fallback) => setNotice({
    type: 'error', text: error.response?.data?.message || fallback,
  });

  const saveConfig = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      await api.put('/api/correo/configuracion', { ...config, port: Number(config.port) });
      setConfig((current) => ({ ...current, password: '' }));
      setNotice({ type: 'success', text: 'Configuración SMTP guardada.' });
      await refresh();
    } catch (error) {
      showError(error, 'No se pudo guardar la configuración SMTP.');
    } finally {
      setBusy(false);
    }
  };

  const sendTest = async () => {
    setBusy(true);
    try {
      await api.post('/api/correo/configuracion/probar', { email: testEmail });
      setNotice({ type: 'success', text: `Correo de prueba enviado a ${testEmail}.` });
    } catch (error) {
      showError(error, 'No se pudo enviar el correo de prueba.');
    } finally {
      setBusy(false);
    }
  };

  const saveTask = async (event) => {
    event.preventDefault();
    setBusy(true);
    const payload = {
      ...taskForm,
      dayOfWeek: taskForm.frequency === 'WEEKLY' ? Number(taskForm.dayOfWeek) : null,
      dayOfMonth: taskForm.frequency === 'MONTHLY' ? Number(taskForm.dayOfMonth) : null,
      daysBeforeWarranty: Number(taskForm.daysBeforeWarranty),
    };
    try {
      if (editingId) await api.put(`/api/correo/tareas/${editingId}`, payload);
      else await api.post('/api/correo/tareas', payload);
      setNotice({ type: 'success', text: editingId ? 'Tarea actualizada.' : 'Tarea programada.' });
      setTaskForm(EMPTY_TASK);
      setEditingId(null);
      await refresh();
    } catch (error) {
      showError(error, 'No se pudo guardar la tarea.');
    } finally {
      setBusy(false);
    }
  };

  const editTask = (task) => {
    setTaskForm({ ...EMPTY_TASK, ...task, sendTime: String(task.sendTime || '08:00').slice(0, 5) });
    setEditingId(task.id);
  };

  const deleteTask = async (task) => {
    if (!window.confirm(`¿Eliminar la tarea "${task.name}"?`)) return;
    try {
      await api.delete(`/api/correo/tareas/${task.id}`);
      setNotice({ type: 'success', text: 'Tarea eliminada.' });
      await refresh();
    } catch (error) {
      showError(error, 'No se pudo eliminar la tarea.');
    }
  };

  const toggleTask = async (task) => {
    try {
      await api.put(`/api/correo/tareas/${task.id}`, { ...task, enabled: !task.enabled });
      await refresh();
    } catch (error) {
      showError(error, 'No se pudo cambiar el estado de la tarea.');
    }
  };

  const runTask = async (task) => {
    setBusy(true);
    try {
      await api.post(`/api/correo/tareas/${task.id}/ejecutar`);
      setNotice({ type: 'success', text: 'Ejecución terminada. Revisa el resultado registrado en la tarea.' });
      await refresh();
    } catch (error) {
      showError(error, 'No se pudo ejecutar la tarea.');
    } finally {
      setBusy(false);
    }
  };

  const resetTask = () => {
    setTaskForm(EMPTY_TASK);
    setEditingId(null);
  };

  const taskTypeLabel = (type) => ({
    WARRANTY_NOTICE: 'Cierre de garantía',
    BRANCH_REPORT: 'Reporte administrativo por sede',
    CUSTOM_MESSAGE: 'Mensaje personalizado',
  }[type] || type);

  return (
    <div className="space-y-8">
      <header className="border-b border-gray-200 pb-4">
        <h2 className="text-lg font-semibold text-gray-900">Correo masivo</h2>
        <p className="mt-1 text-sm text-gray-500">SMTP y tareas programadas</p>
      </header>

      {notice && <div role="status" className={`border-l-4 px-4 py-3 text-sm ${notice.type === 'error' ? 'border-red-500 bg-red-50 text-red-800' : 'border-green-600 bg-green-50 text-green-800'}`}>{notice.text}</div>}

      <section aria-labelledby="smtp-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 id="smtp-heading" className="text-base font-semibold text-gray-900">Servidor de correo</h3>
            <p className="text-sm text-gray-500">Estado: {config.configured ? 'Configurado' : 'Pendiente de configuración'}</p>
          </div>
          {config.passwordConfigured && <span className="text-xs font-medium text-green-700">Contraseña guardada</span>}
        </div>

        <form onSubmit={saveConfig} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <label className={labelClass}>Servidor SMTP<input className={inputClass} name="host" value={config.host} onChange={updateConfig} required disabled={!canWrite} autoComplete="off" /></label>
          <label className={labelClass}>Puerto<input className={inputClass} name="port" type="number" min="1" max="65535" value={config.port} onChange={updateConfig} required disabled={!canWrite} /></label>
          <label className={labelClass}>Usuario SMTP<input className={inputClass} name="username" value={config.username || ''} onChange={updateConfig} disabled={!canWrite} autoComplete="username" /></label>
          <label className={labelClass}>Contraseña SMTP<input className={inputClass} name="password" type="password" value={config.password} onChange={updateConfig} disabled={!canWrite} autoComplete="new-password" placeholder={config.passwordConfigured ? 'Dejar vacía para conservar' : 'Contraseña'} required={!config.passwordConfigured} /></label>
          <label className={labelClass}>Correo remitente<input className={inputClass} name="senderEmail" type="email" value={config.senderEmail || ''} onChange={updateConfig} required disabled={!canWrite} /></label>
          <label className={labelClass}>Nombre remitente<input className={inputClass} name="senderName" value={config.senderName || ''} onChange={updateConfig} disabled={!canWrite} /></label>
          <label className="flex items-center gap-2 text-sm text-gray-700 sm:col-span-2 lg:col-span-3">
            <input type="checkbox" name="startTls" checked={Boolean(config.startTls)} onChange={updateConfig} disabled={!canWrite} className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500" />
            Usar STARTTLS
          </label>
          {canWrite && <div className="flex flex-wrap items-end gap-3 sm:col-span-2 lg:col-span-3">
            <button type="submit" disabled={busy} className="h-10 rounded bg-blue-700 px-4 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-50">Guardar servidor</button>
            <label className={`${labelClass} min-w-56 flex-1`}>Enviar prueba a<input className={inputClass} type="email" value={testEmail} onChange={(event) => setTestEmail(event.target.value)} required /></label>
            <button type="button" onClick={sendTest} disabled={busy || !config.configured || !testEmail} className="h-10 rounded border border-gray-300 px-4 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50">Enviar prueba</button>
          </div>}
        </form>
      </section>

      <section aria-labelledby="tasks-heading" className="space-y-4 border-t border-gray-200 pt-6">
        <div>
          <h3 id="tasks-heading" className="text-base font-semibold text-gray-900">Tareas programadas</h3>
          <p className="text-sm text-gray-500">Diarias, semanales o mensuales</p>
        </div>

        {canWrite && <form onSubmit={saveTask} className="space-y-4 border-b border-gray-200 pb-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <label className={labelClass}>Nombre<input className={inputClass} name="name" value={taskForm.name} onChange={updateTask} required maxLength="120" /></label>
            <label className={labelClass}>Tipo de tarea<select className={inputClass} name="taskType" value={taskForm.taskType} onChange={updateTask}>
              <option value="WARRANTY_NOTICE">Cierre de garantía</option><option value="BRANCH_REPORT">Reporte administrativo por sede</option><option value="CUSTOM_MESSAGE">Mensaje personalizado</option>
            </select></label>
            <label className={labelClass}>Frecuencia<select className={inputClass} name="frequency" value={taskForm.frequency} onChange={updateTask}>
              <option value="DAILY">Diaria</option><option value="WEEKLY">Semanal</option><option value="MONTHLY">Mensual</option>
            </select></label>
            <label className={labelClass}>Hora de envío<input className={inputClass} name="sendTime" type="time" value={taskForm.sendTime} onChange={updateTask} required /></label>
            {taskForm.frequency === 'WEEKLY' && <label className={labelClass}>Día de la semana<select className={inputClass} name="dayOfWeek" value={taskForm.dayOfWeek} onChange={updateTask}>
              <option value="1">Lunes</option><option value="2">Martes</option><option value="3">Miércoles</option><option value="4">Jueves</option><option value="5">Viernes</option><option value="6">Sábado</option><option value="7">Domingo</option>
            </select></label>}
            {taskForm.frequency === 'MONTHLY' && <label className={labelClass}>Día del mes<input className={inputClass} name="dayOfMonth" type="number" min="1" max="31" value={taskForm.dayOfMonth} onChange={updateTask} /></label>}
            {taskForm.taskType !== 'WARRANTY_NOTICE' && <label className={labelClass}>Sede<select className={inputClass} name="codigoSede" value={taskForm.codigoSede} onChange={updateTask} required={taskForm.taskType === 'BRANCH_REPORT'}>
              <option value="">{taskForm.taskType === 'BRANCH_REPORT' ? 'Seleccionar sede' : 'Todas las sedes'}</option>
              {options.sedes.map((branch) => <option key={branch.codigoSede} value={branch.codigoSede}>{branch.nombre} ({branch.codigoSede})</option>)}
            </select></label>}
            {taskForm.taskType === 'WARRANTY_NOTICE' && <>
              <label className={labelClass}>Sede<select className={inputClass} name="codigoSede" value={taskForm.codigoSede} onChange={updateTask}><option value="">Todas las sedes</option>{options.sedes.map((branch) => <option key={branch.codigoSede} value={branch.codigoSede}>{branch.nombre}</option>)}</select></label>
              <label className={labelClass}>Días antes del vencimiento<input className={inputClass} name="daysBeforeWarranty" type="number" min="1" max="365" value={taskForm.daysBeforeWarranty} onChange={updateTask} /></label>
            </>}
            {taskForm.taskType !== 'WARRANTY_NOTICE' && <>
              <label className={labelClass}>Roles destinatarios<select className={`${inputClass} h-28 py-2`} name="recipientRoles" value={taskForm.recipientRoles} onChange={updateRecipients} multiple>{options.roles.map((role) => <option key={role} value={role}>{role}</option>)}</select></label>
              <label className={labelClass}>Usuarios destinatarios<select className={`${inputClass} h-28 py-2`} name="recipientUsernames" value={taskForm.recipientUsernames} onChange={updateRecipients} multiple>{options.users.map((user) => <option key={user.username} value={user.username}>{user.username} · {user.email}</option>)}</select></label>
            </>}
            {taskForm.taskType === 'CUSTOM_MESSAGE' && <>
              <label className={labelClass}>Asunto<input className={inputClass} name="subject" value={taskForm.subject} onChange={updateTask} required maxLength="200" /></label>
              <label className={`${labelClass} sm:col-span-2`}>Mensaje<textarea className="mt-1 min-h-28 w-full rounded border border-gray-300 p-3 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100" name="message" value={taskForm.message} onChange={updateTask} required /></label>
            </>}
            <label className="flex items-center gap-2 self-end pb-3 text-sm text-gray-700"><input type="checkbox" name="enabled" checked={taskForm.enabled} onChange={updateTask} className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500" />Activada</label>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={busy} className="h-10 rounded bg-blue-700 px-4 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-50">{editingId ? 'Guardar cambios' : 'Programar tarea'}</button>
            {editingId && <button type="button" onClick={resetTask} className="h-10 rounded border border-gray-300 px-4 text-sm text-gray-700 hover:bg-gray-50">Cancelar edición</button>}
          </div>
        </form>}

        {tasks.length === 0 ? <p className="py-8 text-center text-sm text-gray-500">No hay tareas de correo programadas.</p> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[760px] border-collapse text-left text-sm">
            <thead><tr className="border-b border-gray-200 text-xs uppercase text-gray-500"><th className="px-3 py-3 font-semibold">Tarea</th><th className="px-3 py-3 font-semibold">Programación</th><th className="px-3 py-3 font-semibold">Sede</th><th className="px-3 py-3 font-semibold">Última ejecución</th>{canWrite && <th className="px-3 py-3 text-right font-semibold">Acciones</th>}</tr></thead>
            <tbody className="divide-y divide-gray-100">{tasks.map((task) => <tr key={task.id} className="align-top hover:bg-gray-50">
              <td className="px-3 py-3"><div className="font-medium text-gray-900">{task.name}</div><div className="mt-1 text-xs text-gray-500">{taskTypeLabel(task.taskType)} · {task.enabled ? 'Activa' : 'Pausada'}</div></td>
              <td className="px-3 py-3 text-gray-700">{task.frequency === 'DAILY' ? 'Diaria' : task.frequency === 'WEEKLY' ? `Semanal · día ${task.dayOfWeek}` : `Mensual · día ${task.dayOfMonth}`} · {String(task.sendTime || '').slice(0, 5)}</td>
              <td className="px-3 py-3 text-gray-700">{task.codigoSede || 'Todas'}</td>
              <td className="px-3 py-3 text-gray-700"><div>{task.lastRunAt ? new Date(task.lastRunAt).toLocaleString() : 'Sin ejecutar'}</div><div className={task.lastRunStatus === 'ERROR' ? 'mt-1 text-xs text-red-700' : 'mt-1 text-xs text-gray-500'}>{task.lastRunMessage || task.lastRunStatus || ''}</div></td>
              {canWrite && <td className="px-3 py-3"><div className="flex justify-end gap-2 whitespace-nowrap">
                <button type="button" onClick={() => toggleTask(task)} className="rounded border border-gray-300 px-2.5 py-1.5 text-xs text-gray-700">{task.enabled ? 'Pausar' : 'Activar'}</button>
                <button type="button" onClick={() => runTask(task)} disabled={busy} className="rounded border border-gray-300 px-2.5 py-1.5 text-xs text-gray-700 disabled:opacity-50">Ejecutar</button>
                <button type="button" onClick={() => editTask(task)} className="rounded border border-gray-300 px-2.5 py-1.5 text-xs text-gray-700">Editar</button>
                <button type="button" onClick={() => deleteTask(task)} className="rounded border border-red-200 px-2.5 py-1.5 text-xs text-red-700">Eliminar</button>
              </div></td>}
            </tr>)}</tbody>
          </table></div>
        )}
      </section>
    </div>
  );
}