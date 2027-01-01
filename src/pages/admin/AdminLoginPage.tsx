import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { hasAnyRole } from '../../utils/access';
import { toast } from 'react-hot-toast';
import { 
    Lock,
    User,
    ShieldCheck,
    ArrowRight
} from 'lucide-react';
import { useAuthStore } from '../../store/auth/authStore';
import { useSiteSettings } from '../../app/SiteSettingsContext';
import SiteLogo from '../../components/common/SiteLogo';

const AdminLoginPage: React.FC = () => {
    const { settings } = useSiteSettings();
    const [credentials, setCredentials] = useState({
        username: '',
        password: '',
        accessKey: ''
    });
    const [isLoading, setIsLoading] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');
    const { login } = useAuthStore();
    const navigate = useNavigate();

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setCredentials(prev => ({
            ...prev,
            [e.target.name]: e.target.value
        }));
        if (errorMsg) setErrorMsg(''); // clear error on new input
    };

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);
        setErrorMsg('');
        try {
            await login({ identifier: credentials.username.trim(), password: credentials.password });
            if (!hasAnyRole(useAuthStore.getState().user, ['admin','superAdmin'])) {
                toast.error('This account does not have administrator access.', { id: 'admin-login' });
                navigate('/not-authorized', { replace: true });
                return;
            }
            toast.success('Signed in as administrator.', { id: 'admin-login' });
            navigate('/admin');
        } catch (err: any) {
            const msg = err?.response?.data?.message || err?.message || 'Invalid credentials. Access denied.';
            setErrorMsg(msg);
            toast.error(msg, { id: 'admin-login' });
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-brand-mint/50 flex flex-col items-center justify-center p-4 sm:p-6 lg:p-8 font-sans">
            {/* Logo */}
            <div className="mb-6 flex items-center gap-3">
                <SiteLogo src={settings.SITE_LOGO} siteName={settings.SITE_NAME} className="w-9 h-9 rounded-xl shadow-btn-navy object-contain" />
                <span className="text-xl font-black text-brand-navy tracking-tight uppercase">{settings.SITE_NAME}</span>
                <span className="text-xs font-black text-brand-emerald bg-brand-mint px-3 py-1.5 rounded-full border border-brand-emerald/20 ml-2 uppercase tracking-widest">Admin</span>
            </div>

            {/* Main Card */}
            <div className="w-full max-w-md bg-surface rounded-3xl shadow-card p-6 sm:p-8 border border-slate-100">
                <div className="text-center mb-6">
                    <div className="w-14 h-14 bg-brand-mint rounded-2xl flex items-center justify-center mx-auto mb-4 border border-brand-emerald/20">
                        <ShieldCheck className="w-7 h-7 text-brand-emerald" />
                    </div>
                    <h1 className="text-xl font-bold text-brand-navy mb-1">{settings.SITE_NAME} Control</h1>
                    <p className="text-slate-500 font-medium text-sm">Restricted area. Authorized personnel only.</p>
                </div>

                {errorMsg && (
                    <div className="mb-6 p-4 text-sm font-semibold text-red-600 bg-red-50 rounded-xl border border-red-100 flex items-start gap-3">
                        <ShieldCheck size={16} className="mt-0.5 shrink-0" />
                        <span>{errorMsg}</span>
                    </div>
                )}

                <form onSubmit={handleLogin} className="space-y-4">
                    <div className="space-y-2">
                        <label className="text-sm font-bold text-slate-700 block">Operator ID</label>
                        <div className="relative group">
                            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-400 group-focus-within:text-brand-emerald transition-colors">
                                <User size={18} />
                            </div>
                            <input
                                name="username"
                                type="text"
                                required
                                value={credentials.username}
                                onChange={handleChange}
                                className="block w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-emerald/20 focus:border-brand-emerald/50 transition-all font-medium"
                                placeholder="Admin username"
                            />
                        </div>
                    </div>

                    <div className="space-y-2">
                        <label className="text-sm font-bold text-slate-700 block">Password</label>
                        <div className="relative group">
                            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-400 group-focus-within:text-brand-emerald transition-colors">
                                <Lock size={18} />
                            </div>
                            <input
                                name="password"
                                type="password"
                                required
                                value={credentials.password}
                                onChange={handleChange}
                                className="block w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-emerald/20 focus:border-brand-emerald/50 transition-all font-medium"
                                placeholder="••••••••"
                            />
                        </div>
                    </div>

                    <button
                        type="submit"
                        disabled={isLoading}
                        className="w-full bg-brand-emerald hover:bg-brand-emerald-600 text-white font-bold py-3 px-6 rounded-xl shadow-btn active:scale-[0.98] transition-all flex items-center justify-center gap-2 group disabled:opacity-70 disabled:active:scale-100"
                    >
                        {isLoading ? (
                            <div className="w-6 h-6 border-4 border-white/20 border-t-white rounded-full animate-spin"></div>
                        ) : (
                            <>
                                <span>Access Control Panel</span>
                                <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />
                            </>
                        )}
                    </button>

                    <p className="text-center text-slate-500 font-medium">
                        <Link to="/login" title="Public Portal" className="text-brand-emerald font-bold hover:text-brand-emerald-600 transition-colors">
                            Return to public portal
                        </Link>
                    </p>
                </form>
            </div>

            {/* Footer Links */}
            <div className="mt-8 flex gap-6 text-xs font-bold text-slate-400 uppercase tracking-widest">
                <Link to="/help" className="hover:text-brand-navy transition-colors">Help</Link>
                <Link to="/privacy" className="hover:text-brand-navy transition-colors">Privacy</Link>
                <Link to="/terms" className="hover:text-brand-navy transition-colors">Terms</Link>
            </div>
            <p className="mt-3 text-[10px] text-slate-300 font-bold uppercase tracking-[0.2em]">
                © {new Date().getFullYear()} {settings.SITE_NAME}. All rights reserved.
            </p>
        </div>
    );
};

export default AdminLoginPage;
