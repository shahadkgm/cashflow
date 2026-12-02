import { createFileRoute } from '@tanstack/react-router'
import { KeyRound, Moon, Shield, Sun, User } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { Button } from '@/client/components/ui/Button'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/client/components/ui/Card'
import { InputField } from '@/client/components/ui/FormControls'
import {
  useChangePasswordMutation,
  useUpdateProfileMutation,
} from '@/client/queries/financeQueries'
import { useUIStore } from '@/client/store/uiStore'
import { formatDateTimeIST } from '@/shared/utils/date'

export const Route = createFileRoute('/_app/settings')({
  component: SettingsPage,
})

function SettingsPage() {
  const { user } = Route.useRouteContext()
  const { theme, setTheme } = useUIStore()
  const updateProfile = useUpdateProfileMutation()
  const changePassword = useChangePasswordMutation()

  const [name, setName] = useState(user.name)
  const [email, setEmail] = useState(user.email)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  const handleProfileSave = async (e: FormEvent) => {
    e.preventDefault()
    try {
      await updateProfile.mutateAsync({ name, email })
      toast.success('Profile updated')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update profile')
    }
  }

  const handlePasswordSave = async (e: FormEvent) => {
    e.preventDefault()
    if (newPassword !== confirmPassword) {
      toast.error('New password and confirmation do not match')
      return
    }
    try {
      await changePassword.mutateAsync({ currentPassword, newPassword })
      toast.success('Password updated successfully')
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to change password')
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
          Settings & Security
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Manage your private owner profile, password, and display preferences
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <User className="h-4 w-4 text-[#5537EE]" />
              <CardTitle>Owner Profile</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleProfileSave} className="space-y-4">
              <InputField
                id="set-username"
                label="Username"
                value={user.username}
                disabled
              />
              <InputField
                id="set-name"
                label="Display Name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <InputField
                id="set-email"
                label="Email Address"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <div className="text-[11px] text-slate-400">
                Account created: {formatDateTimeIST(user.createdAt)}
              </div>
              <Button type="submit" loading={updateProfile.isPending}>
                Save Profile
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-[#5537EE]" />
              <CardTitle>Change Password</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handlePasswordSave} className="space-y-4">
              <InputField
                id="set-cur-pass"
                label="Current Password"
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
              <InputField
                id="set-new-pass"
                label="New Password (min 8 chars)"
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
              <InputField
                id="set-confirm-pass"
                label="Confirm New Password"
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
              <Button type="submit" loading={changePassword.isPending}>
                Update Password
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Appearance</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setTheme('light')}
                className={`flex items-center gap-2.5 rounded-xl border p-3.5 text-xs font-semibold cursor-pointer ${
                  theme === 'light'
                    ? 'border-[#5537EE] bg-[#5537EE]/10 text-[#5537EE]'
                    : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                }`}
              >
                <Sun className="h-4 w-4" />
                Light Mode
              </button>
              <button
                type="button"
                onClick={() => setTheme('dark')}
                className={`flex items-center gap-2.5 rounded-xl border p-3.5 text-xs font-semibold cursor-pointer ${
                  theme === 'dark'
                    ? 'border-[#5537EE] bg-[#5537EE]/10 text-indigo-300'
                    : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                }`}
              >
                <Moon className="h-4 w-4" />
                Dark Mode
              </button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-emerald-600" />
              <CardTitle>Ledger & Security Standards</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
            <p>
              <strong>Currency Precision:</strong> All INR values are stored as integer paise (₹100.50 = 10050 paise).
            </p>
            <p>
              <strong>Timezone:</strong> Daily, weekly, monthly, and yearly reports use India Standard Time (Asia/Kolkata).
            </p>
            <p>
              <strong>Session Security:</strong> HttpOnly SameSite JWT cookies with scrypt password hashing.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
