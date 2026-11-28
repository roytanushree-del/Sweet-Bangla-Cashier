import React, { useState } from 'react';
import { LogOut, ShieldCheck, UserCheck } from 'lucide-react';
import { motion } from 'motion/react';
import { DEFAULT_EVENT_LOGO_PATH } from '../data/initialCatalog';
import { updateOwnRequestedProfile } from '../services/firestoreService';
import { BrandingSettings, StaffMember, UserRole } from '../types/pos';

interface AuthGateProps {
  mode: 'signin' | 'pending';
  branding: BrandingSettings;
  staffProfile?: StaffMember | null;
  authError?: string | null;
  onGoogleSignIn?: () => void;
  onSignOut?: () => void;
  signingIn?: boolean;
}

export const AuthGate: React.FC<AuthGateProps> = ({
  mode,
  branding,
  staffProfile,
  authError,
  onGoogleSignIn,
  onSignOut,
  signingIn = false,
}) => {
  const [operatorLabel, setOperatorLabel] = useState(staffProfile?.operatorLabel || 'Aishik');
  const [requestedRole, setRequestedRole] = useState<UserRole>(
    staffProfile?.requestedRole || UserRole.CASHIER
  );
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const logoSrc = branding.logoDataUrl || DEFAULT_EVENT_LOGO_PATH;

  const handleSaveRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffProfile) return;
    setSaving(true);
    setSavedNotice(false);
    try {
      await updateOwnRequestedProfile(staffProfile.uid, operatorLabel, requestedRole);
      setSavedNotice(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF6F0] flex flex-col items-center justify-center p-6">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
        className="max-w-md w-full bg-white border border-[#E5D8C8] rounded-2xl p-8 shadow-sm"
      >
        <div className="flex flex-col items-center text-center mb-8">
          <div className="w-20 h-20 rounded-xl overflow-hidden border border-[#E5D8C8] bg-[#FAF6F0] mb-4 transition-transform duration-200 hover:scale-105 animate-gentle-float">
            <img
              src={logoSrc}
              alt={`${branding.eventName} Logo`}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <p className="text-xs font-medium tracking-wider uppercase text-[#0E5E63] mb-1">
            {branding.eventName}
          </p>
          <h1 className="font-display text-3xl font-bold text-[#3B2219] tracking-tight">
            {branding.brandName}
          </h1>
          <p className="text-sm text-[#6B4F43] mt-1">{branding.subtitle}</p>
        </div>

        {mode === 'signin' ? (
          <div>
            <div className="border-t border-[#EFE6D8] pt-6 mb-6">
              <h2 className="text-base font-semibold text-[#2A1812] mb-1.5">
                Stall Operator Sign In
              </h2>
              <p className="text-sm text-[#6B4F43] leading-relaxed">
                Sign in with Google to access the live cashier terminal, kitchen preparation board, and order history across devices.
              </p>
            </div>

            {authError && (
              <div className="mb-4 p-3 rounded-lg bg-[#FDF2F2] border border-[#F5C2C2] text-xs text-[#9B2C2C]">
                {authError}
              </div>
            )}

            <motion.button
              type="button"
              onClick={onGoogleSignIn}
              disabled={signingIn}
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.98 }}
              transition={{ duration: 0.14 }}
              className="w-full flex items-center justify-center gap-3 px-5 py-3 bg-[#3B2219] text-[#FAF6F0] text-sm font-semibold rounded-xl hover:bg-[#2A1812] disabled:opacity-60 transition-colors cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4 text-[#D49A2A]" />
              {signingIn ? 'Signing in...' : 'Sign in with Google'}
            </motion.button>
          </div>
        ) : (
          <div className="border-t border-[#EFE6D8] pt-6">
            <div className="flex items-start gap-3 mb-5">
              <UserCheck className="w-5 h-5 text-[#D49A2A] shrink-0 mt-0.5" />
              <div>
                <h2 className="text-base font-semibold text-[#2A1812]">
                  Waiting for Stall Admin Approval
                </h2>
                <p className="text-xs text-[#6B4F43] mt-1 leading-relaxed">
                  Signed in as <span className="font-semibold text-[#2A1812]">{staffProfile?.email}</span>. Ask the stall administrator to approve your device in Admin &gt; Staff Access.
                </p>
              </div>
            </div>

            <form onSubmit={handleSaveRequest} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#5C4033] mb-1">
                  Operator Name
                </label>
                <input
                  type="text"
                  value={operatorLabel}
                  onChange={(e) => setOperatorLabel(e.target.value)}
                  maxLength={60}
                  placeholder="e.g. Aishik or Namasya"
                  className="w-full px-3.5 py-2 text-sm bg-[#FAF6F0] border border-[#DFD1C0] rounded-lg focus:outline-none focus:border-[#0E5E63]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5C4033] mb-1">
                  Requested Station
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setRequestedRole(UserRole.CASHIER)}
                    className={`px-3 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                      requestedRole === UserRole.CASHIER
                        ? 'bg-[#0E5E63] text-white border-[#0E5E63]'
                        : 'bg-[#FAF6F0] text-[#5C4033] border-[#DFD1C0]'
                    }`}
                  >
                    Cashier Desk
                  </button>
                  <button
                    type="button"
                    onClick={() => setRequestedRole(UserRole.PREP)}
                    className={`px-3 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                      requestedRole === UserRole.PREP
                        ? 'bg-[#0E5E63] text-white border-[#0E5E63]'
                        : 'bg-[#FAF6F0] text-[#5C4033] border-[#DFD1C0]'
                    }`}
                  >
                    Prep Kitchen
                  </button>
                </div>
              </div>

              {savedNotice && (
                <p className="text-xs font-medium text-[#0E5E63]">
                  Request updated. Waiting for Admin confirmation.
                </p>
              )}

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 px-4 py-2.5 bg-[#3B2219] text-[#FAF6F0] text-xs font-semibold rounded-lg hover:bg-[#2A1812] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {saving ? 'Updating...' : 'Update Request'}
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 border border-[#DFD1C0] text-[#5C4033] text-xs font-semibold rounded-lg hover:bg-[#FAF6F0] transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </div>
            </form>
          </div>
        )}
      </motion.div>
    </div>
  );
};
