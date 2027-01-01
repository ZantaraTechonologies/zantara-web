import { Link } from 'react-router-dom';
import { ArrowLeft, KeyRound } from 'lucide-react';
import { useSiteSettings } from '../../app/SiteSettingsContext';
import SiteLogo from '../../components/common/SiteLogo';

export default function UserForgotPasswordPage() {
    const { settings } = useSiteSettings();
    return (
        <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-brand-mint/50 flex flex-col font-sans">
            <header className="w-full h-16 bg-surface border-b border-slate-100 flex items-center justify-between px-6 sm:px-12">
                <div className="flex items-center gap-3">
                    <SiteLogo src={settings.SITE_LOGO} siteName={settings.SITE_NAME} className="w-8 h-8 rounded-lg object-contain" />
                    <span className="text-xl font-black text-brand-navy tracking-tight uppercase">{settings.SITE_NAME}</span>
                </div>
                <Link to="/login" className="bg-brand-emerald hover:bg-brand-emerald-600 text-white px-6 py-2 rounded-xl font-bold text-sm shadow-btn">Log In</Link>
            </header>
            <main className="flex-grow flex items-center justify-center p-4">
                <div className="w-full max-w-lg bg-surface rounded-3xl shadow-card p-6 sm:p-8 border border-slate-100 text-center space-y-5">
                    <div className="mx-auto grid place-items-center w-14 h-14 bg-brand-mint rounded-full border border-brand-emerald/20">
                        <KeyRound className="text-brand-emerald w-7 h-7" />
                    </div>
                    <h1 className="text-2xl font-extrabold text-heading">Forgot Password?</h1>
                    <p className="text-body">Password reset is unavailable on this website. Contact {settings.SITE_NAME} support for help recovering your account.</p>
                    {settings.SUPPORT_EMAIL && <p className="text-success font-semibold break-all">{settings.SUPPORT_EMAIL}</p>}
                    {settings.SUPPORT_PHONE && <p className="text-body">{settings.SUPPORT_PHONE}</p>}
                    <p className="text-muted text-sm">Never share your password, PIN or verification code.</p>
                    <Link to="/login" className="inline-flex items-center gap-2 text-sm font-bold text-success hover:underline">
                        <ArrowLeft size={16} /> Back to Login
                    </Link>
                </div>
            </main>
            <footer className="py-5 text-center border-t border-slate-100 bg-surface text-xs text-muted">
                © {new Date().getFullYear()} {settings.SITE_NAME}. ALL RIGHTS RESERVED.
            </footer>
        </div>
    );
}
