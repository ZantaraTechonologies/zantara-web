import React, { useState, useEffect } from 'react';
import { 
  Settings, 
  Globe, 
  Users, 
  Save, 
  RefreshCw, 
  CheckCircle,
  AlertCircle,
  Bell,
  ChevronRight
} from 'lucide-react';
import { Link } from 'react-router-dom';
import apiClient from '../../services/api/apiClient';
import toast from 'react-hot-toast';
import { useSiteSettings } from '../../app/SiteSettingsContext';
import AdminOnboardingSettingsCard from '../../components/admin/AdminOnboardingSettingsCard';

const AdminSettingsPage: React.FC = () => {
    const { refetch: refetchSiteSettings } = useSiteSettings();
    const [settings, setSettings] = useState<any>({
        SITE_NAME: '',
        SITE_URL: '',
        SITE_LOGO: '',
        SUPPORT_EMAIL: '',
        SUPPORT_PHONE: '',
        BUSINESS_ADDRESS: '',
        REFERRAL_RATE: 0,
        APP_LOCK_TIMEOUT_MINUTES: 3,
        TRANSFER_FEE_CONFIG: {
            type: 'tiered',
            increment: 500,
            feePerIncrement: 20,
            value: 0
        },
        WITHDRAWAL_FEE_CONFIG: {
            type: 'percentage',
            value: 10
        }
    });
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        loadSettings();
    }, []);

    const loadSettings = async () => {
        setLoading(true);
        try {
            const res = await apiClient.get('/admin/settings/business');
            if (res.data.success) {
                // Ensure TRANSFER_FEE_CONFIG is initialized
                const fetched = res.data.data;
                if (!fetched.TRANSFER_FEE_CONFIG) {
                    fetched.TRANSFER_FEE_CONFIG = { type: 'tiered', increment: 500, feePerIncrement: 20, value: 0 };
                }
                if (!fetched.WITHDRAWAL_FEE_CONFIG) {
                    fetched.WITHDRAWAL_FEE_CONFIG = { type: 'percentage', value: 10 };
                }
                setSettings(fetched);
            }
        } catch (err: any) {
            toast.error(err.response?.data?.message || "Failed to load settings");
        } finally {
            setLoading(false);
        }
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        try {
            const res = await apiClient.post('/admin/settings/business', settings);
            if (res.data?.success !== true) throw new Error();
            toast.success('Settings saved successfully!', { id: 'business-settings' });
            await Promise.all([loadSettings(), refetchSiteSettings()]);
        } catch (err: any) {
            toast.error(err.response?.data?.message || 'Settings update not confirmed.', { id: 'business-settings' });
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="p-6 max-w-4xl mx-auto space-y-6 animate-in fade-in duration-500">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900">
                        Business Settings
                    </h1>
                    <p className="text-slate-500 text-sm mt-1">
                        Configure your platform's identity, security, and financial parameters.
                    </p>
                </div>
                <button 
                    onClick={loadSettings}
                    className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-500 transition-all border border-slate-100"
                >
                    <RefreshCw className="w-5 h-5" />
                </button>
            </div>

            <AdminOnboardingSettingsCard />

            {loading ? (
                <div className="flex min-h-[400px] items-center justify-center rounded-2xl border border-slate-100 bg-surface">
                    <RefreshCw className="h-8 w-8 animate-spin text-primary" />
                </div>
            ) : <form onSubmit={handleSave} className="space-y-6 pb-10">
                {/* Site Identity Card */}
                <div className="bg-surface border border-slate-100 rounded-2xl overflow-hidden group hover:border-primary/30 transition-all duration-300">
                    <div className="p-6 border-b border-slate-100 flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-primary/10 text-primary">
                            <Globe className="w-5 h-5" />
                        </div>
                        <h2 className="text-xl font-semibold text-slate-900">Site Identity</h2>
                    </div>
                    <div className="p-6 space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-slate-500 mb-2">Platform Name</label>
                            <input 
                                type="text" 
                                value={settings.SITE_NAME}
                                onChange={(e) => setSettings({ ...settings, SITE_NAME: e.target.value })}
                                placeholder="Enter your business name (e.g. Zantara)"
                                className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-3 text-slate-900 focus:outline-none focus:border-primary transition-all"
                            />
                            <p className="text-xs text-slate-400 mt-2 flex items-center gap-1">
                                <AlertCircle className="w-3 h-3" />
                                This name appears in email footers, page titles, and receipts.
                            </p>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-500 mb-2">Website URL</label>
                            <input 
                                type="url" 
                                value={settings.SITE_URL}
                                onChange={(e) => setSettings({ ...settings, SITE_URL: e.target.value })}
                                placeholder="https://zantara.example.com"
                                className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-3 text-slate-900 focus:outline-none focus:border-primary transition-all"
                            />
                            <p className="text-xs text-slate-400 mt-2">
                                Your public site URL shown on receipts and support pages.
                            </p>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-500 mb-2">Logo URL</label>
                            <input 
                                type="url" 
                                value={settings.SITE_LOGO}
                                onChange={(e) => setSettings({ ...settings, SITE_LOGO: e.target.value })}
                                placeholder="https://zantara.example.com/logo.png"
                                className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-3 text-slate-900 focus:outline-none focus:border-primary transition-all"
                            />
                            <p className="text-xs text-slate-400 mt-2">
                                Square logo used on printed receipts. Leave empty to use the platform name.
                            </p>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-500 mb-2">Support Email</label>
                            <input 
                                type="email" 
                                value={settings.SUPPORT_EMAIL}
                                onChange={(e) => setSettings({ ...settings, SUPPORT_EMAIL: e.target.value })}
                                placeholder="support@zantara.example.com"
                                className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-3 text-slate-900 focus:outline-none focus:border-primary transition-all"
                            />
                            <p className="text-xs text-slate-400 mt-2 flex items-center gap-1">
                                <AlertCircle className="w-3 h-3" />
                                Shown on receipts and used for customer support contact.
                            </p>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-500 mb-2">Support Phone</label>
                            <input 
                                type="tel" 
                                value={settings.SUPPORT_PHONE}
                                onChange={(e) => setSettings({ ...settings, SUPPORT_PHONE: e.target.value })}
                                placeholder="+234 800 000 0000"
                                className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-3 text-slate-900 focus:outline-none focus:border-primary transition-all"
                            />
                            <p className="text-xs text-slate-400 mt-2">
                                International format (e.g. +234...). Shown on receipts and support pages.
                            </p>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-500 mb-2">Business Address</label>
                            <textarea
                                value={settings.BUSINESS_ADDRESS || ''}
                                onChange={(e) => setSettings({ ...settings, BUSINESS_ADDRESS: e.target.value })}
                                maxLength={500}
                                rows={4}
                                placeholder="Enter your verified business address"
                                className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-3 text-slate-900 focus:outline-none focus:border-primary transition-all resize-y"
                            />
                            <p className="text-xs text-slate-400 mt-2">
                                Shown on the public website, support page, and receipts. Line breaks are preserved.
                            </p>
                        </div>
                    </div>
                </div>

                {/* Referral & Growth Card */}
                <div className="bg-surface border border-slate-100 rounded-2xl overflow-hidden group hover:border-blue-500/30 transition-all duration-300">
                    <div className="p-6 border-b border-slate-100 flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-blue-500/10 text-blue-500">
                            <Users className="w-5 h-5" />
                        </div>
                        <h2 className="text-xl font-semibold text-slate-900">Growth & Referrals</h2>
                    </div>
                    <div className="p-6 space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-slate-500 mb-2">Default Commission Rate (%)</label>
                            <div className="relative">
                                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-medium">%</span>
                                <input 
                                    type="number" 
                                    step="0.001"
                                    value={settings.REFERRAL_RATE}
                                    onChange={(e) => setSettings({ ...settings, REFERRAL_RATE: Number(e.target.value) })}
                                    className="w-full bg-slate-50 border border-slate-100 rounded-xl pl-10 pr-4 py-3 text-slate-900 focus:outline-none focus:border-blue-500 transition-all"
                                    placeholder="0.01"
                                />
                            </div>
                            <p className="text-xs text-slate-400 mt-2 flex items-center gap-1">
                                <CheckCircle className="w-3 h-3 text-emerald-500" />
                                Percentage of purchase profit earned by referrers on every transaction.
                            </p>
                        </div>
                    </div>
                </div>

                {/* Wallet & Transfer Fees Card */}
                <div className="bg-surface border border-slate-100 rounded-2xl overflow-hidden group hover:border-orange-500/30 transition-all duration-300">
                    <div className="p-6 border-b border-slate-100 flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-orange-500/10 text-orange-500">
                            <Settings className="w-5 h-5" />
                        </div>
                        <h2 className="text-xl font-semibold text-slate-900">Wallet &amp; Internal Transfers</h2>
                    </div>
                    <div className="p-6 space-y-8">

                        {/* --- Transfer Fee Section --- */}
                        <div className="space-y-4">
                            <h3 className="text-sm font-bold text-orange-500 uppercase tracking-wider flex items-center gap-2">
                                <span className="w-2 h-2 rounded-full bg-orange-500 inline-block"></span>
                                Internal Transfer Fee
                            </h3>
                            <div>
                                <label className="block text-sm font-medium text-slate-500 mb-2">Fee Type</label>
                                <select 
                                    value={settings.TRANSFER_FEE_CONFIG?.type || 'tiered'}
                                    onChange={(e) => setSettings({ 
                                        ...settings, 
                                        TRANSFER_FEE_CONFIG: { ...settings.TRANSFER_FEE_CONFIG, type: e.target.value } 
                                    })}
                                    className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-3 text-slate-900 focus:outline-none focus:border-orange-500 transition-all"
                                >
                                    <option value="tiered">Tiered (e.g. ₦20 per ₦500)</option>
                                    <option value="flat">Flat Fee (Fixed amount)</option>
                                    <option value="percentage">Percentage (%)</option>
                                </select>
                            </div>

                            {settings.TRANSFER_FEE_CONFIG?.type === 'tiered' && (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-medium text-slate-500 mb-2">Increment (₦)</label>
                                        <input 
                                            type="number" 
                                            value={settings.TRANSFER_FEE_CONFIG?.increment}
                                            onChange={(e) => setSettings({ 
                                                ...settings, 
                                                TRANSFER_FEE_CONFIG: { ...settings.TRANSFER_FEE_CONFIG, increment: Number(e.target.value) } 
                                            })}
                                            className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-3 text-slate-900 focus:outline-none focus:border-orange-500 transition-all"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-slate-500 mb-2">Fee per Increment (₦)</label>
                                        <input 
                                            type="number" 
                                            value={settings.TRANSFER_FEE_CONFIG?.feePerIncrement}
                                            onChange={(e) => setSettings({ 
                                                ...settings, 
                                                TRANSFER_FEE_CONFIG: { ...settings.TRANSFER_FEE_CONFIG, feePerIncrement: Number(e.target.value) } 
                                            })}
                                            className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-3 text-slate-900 focus:outline-none focus:border-orange-500 transition-all"
                                        />
                                    </div>
                                </div>
                            )}

                            {(settings.TRANSFER_FEE_CONFIG?.type === 'flat' || settings.TRANSFER_FEE_CONFIG?.type === 'percentage') && (
                                <div>
                                    <label className="block text-sm font-medium text-slate-500 mb-2">
                                        {settings.TRANSFER_FEE_CONFIG?.type === 'flat' ? 'Flat Fee (₦)' : 'Fee Percentage (%)'}
                                    </label>
                                    <input 
                                        type="number" 
                                        step="0.01"
                                        value={settings.TRANSFER_FEE_CONFIG?.value}
                                        onChange={(e) => setSettings({ 
                                            ...settings, 
                                            TRANSFER_FEE_CONFIG: { ...settings.TRANSFER_FEE_CONFIG, value: Number(e.target.value) } 
                                        })}
                                        className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-3 text-slate-900 focus:outline-none focus:border-orange-500 transition-all"
                                    />
                                </div>
                            )}
                        </div>

                        {/* Divider */}
                        <div className="border-t border-slate-100" />

                        {/* --- Withdrawal Fee Section --- */}
                        <div className="space-y-4">
                            <h3 className="text-sm font-bold text-red-500 uppercase tracking-wider flex items-center gap-2">
                                <span className="w-2 h-2 rounded-full bg-red-500 inline-block"></span>
                                Bank Withdrawal Fee
                            </h3>
                            <div>
                                <label className="block text-sm font-medium text-slate-500 mb-2">Fee Type</label>
                                <select 
                                    value={settings.WITHDRAWAL_FEE_CONFIG?.type || 'percentage'}
                                    onChange={(e) => setSettings({ 
                                        ...settings, 
                                        WITHDRAWAL_FEE_CONFIG: { ...settings.WITHDRAWAL_FEE_CONFIG, type: e.target.value } 
                                    })}
                                    className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-3 text-slate-900 focus:outline-none focus:border-red-500 transition-all"
                                >
                                    <option value="tiered">Tiered (e.g. ₦20 per ₦500)</option>
                                    <option value="flat">Flat Fee (Fixed amount)</option>
                                    <option value="percentage">Percentage (%)</option>
                                </select>
                            </div>

                            {settings.WITHDRAWAL_FEE_CONFIG?.type === 'tiered' && (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-medium text-slate-500 mb-2">Increment (₦)</label>
                                        <input 
                                            type="number" 
                                            value={settings.WITHDRAWAL_FEE_CONFIG?.increment ?? 500}
                                            onChange={(e) => setSettings({ 
                                                ...settings, 
                                                WITHDRAWAL_FEE_CONFIG: { ...settings.WITHDRAWAL_FEE_CONFIG, increment: Number(e.target.value) } 
                                            })}
                                            className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-3 text-slate-900 focus:outline-none focus:border-red-500 transition-all"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-slate-500 mb-2">Fee per Increment (₦)</label>
                                        <input 
                                            type="number" 
                                            value={settings.WITHDRAWAL_FEE_CONFIG?.feePerIncrement ?? 20}
                                            onChange={(e) => setSettings({ 
                                                ...settings, 
                                                WITHDRAWAL_FEE_CONFIG: { ...settings.WITHDRAWAL_FEE_CONFIG, feePerIncrement: Number(e.target.value) } 
                                            })}
                                            className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-3 text-slate-900 focus:outline-none focus:border-red-500 transition-all"
                                        />
                                    </div>
                                </div>
                            )}

                            {(settings.WITHDRAWAL_FEE_CONFIG?.type === 'flat' || settings.WITHDRAWAL_FEE_CONFIG?.type === 'percentage') && (
                                <div>
                                    <label className="block text-sm font-medium text-slate-500 mb-2">
                                        {settings.WITHDRAWAL_FEE_CONFIG?.type === 'flat' ? 'Flat Fee (₦)' : 'Fee Percentage (%)'}
                                    </label>
                                    <input 
                                        type="number" 
                                        step="0.01"
                                        value={settings.WITHDRAWAL_FEE_CONFIG?.value ?? 10}
                                        onChange={(e) => setSettings({ 
                                            ...settings, 
                                            WITHDRAWAL_FEE_CONFIG: { ...settings.WITHDRAWAL_FEE_CONFIG, value: Number(e.target.value) } 
                                        })}
                                        className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-3 text-slate-900 focus:outline-none focus:border-red-500 transition-all"
                                    />
                                </div>
                            )}
                        </div>

                    </div>
                </div>

                {/* Communication & Notifications Card */}
                <div className="bg-surface border border-slate-100 rounded-2xl overflow-hidden group hover:border-emerald-500/30 transition-all duration-300">
                    <div className="p-6 border-b border-slate-100 flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-500">
                            <Bell className="w-5 h-5" />
                        </div>
                        <h2 className="text-xl font-semibold text-slate-900">Communication & Notifications</h2>
                    </div>
                    <div className="p-6 flex flex-col md:flex-row items-center justify-between gap-4">
                        <div>
                            <p className="text-sm text-slate-500">Configure which SMS and Emails are sent to users for transactions and security.</p>
                        </div>
                        <Link 
                            to="/admin/settings/notifications"
                            className="px-6 py-2 bg-emerald-600/10 hover:bg-emerald-600/20 text-emerald-500 rounded-xl text-sm font-bold border border-emerald-500/20 transition-all flex items-center gap-2 whitespace-nowrap"
                        >
                            Configure Channels
                            <ChevronRight className="w-4 h-4" />
                        </Link>
                    </div>
                </div>

                {/* Mobile App Security Card */}
                <div className="bg-surface border border-slate-100 rounded-2xl overflow-hidden group hover:border-teal-500/30 transition-all duration-300">
                    <div className="p-6 border-b border-slate-100 flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-teal-500/10 text-teal-500">
                            <Settings className="w-5 h-5" />
                        </div>
                        <h2 className="text-xl font-semibold text-slate-900">Mobile App Security</h2>
                    </div>
                    <div className="p-6 space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-slate-500 mb-2">App Lock Timeout (Minutes)</label>
                            <input 
                                type="number" 
                                min="1"
                                value={settings.APP_LOCK_TIMEOUT_MINUTES}
                                onChange={(e) => setSettings({ ...settings, APP_LOCK_TIMEOUT_MINUTES: parseInt(e.target.value) || 3 })}
                                className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-3 text-slate-900 focus:outline-none focus:border-teal-500 transition-all"
                            />
                        </div>
                    </div>
                </div>

                {/* Save Button */}
                <div className="flex items-center justify-end pt-4">
                    <button 
                        type="submit"
                        disabled={saving}
                        className="flex items-center gap-2 px-8 py-3 bg-primary hover:bg-primary/90 text-white font-semibold rounded-xl transition-all hover:scale-[1.02] active:scale-95 disabled:opacity-50 disabled:hover:scale-100 shadow-lg shadow-primary/20"
                    >
                        {saving ? (
                            <RefreshCw className="w-5 h-5 animate-spin" />
                        ) : (
                            <Save className="w-5 h-5" />
                        )}
                        {saving ? "Saving Changes..." : "Save Settings"}
                    </button>
                </div>
            </form>}
        </div>
    );
};

export default AdminSettingsPage;
