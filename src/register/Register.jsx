import { useState, useRef, useEffect } from 'react';
import iconImg from '../assets/icon.png';
import { signupApi, verifyEmailApi, resendOtpApi } from '~/features/auth/services/auth-api';
import { getLocalizedErrorMessage } from '~/shared/lib/error-codes';
import { useTranslation } from '~/providers/i18n-provider';

export default function Register({
  onClose,
  onSubmit,
  onGoogle,
  onLogin,
}) {
  const { t } = useTranslation();
  const [step, setStep] = useState('register'); // 'register' | 'otp'
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [pending, setPending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [showSuccessModal, setShowSuccessModal] = useState(false);

  const otpInputsRef = useRef([]);

  // Cooldown countdown timer for Resend OTP
  useEffect(() => {
    let timer;
    if (resendCooldown > 0) {
      timer = setInterval(() => {
        setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [resendCooldown]);

  // Focus first OTP input when transitioning to OTP step
  useEffect(() => {
    if (step === 'otp') {
      setTimeout(() => {
        otpInputsRef.current[0]?.focus();
      }, 100);
    }
  }, [step]);

  const validateRegister = () => {
    const nextErrors = {};
    const trimmedEmail = email.trim();

    if (!firstName.trim()) {
      nextErrors.firstName = t('auth.firstNameRequired', 'Vui lòng nhập tên');
    }

    if (!lastName.trim()) {
      nextErrors.lastName = t('auth.lastNameRequired', 'Vui lòng nhập họ');
    }

    if (!trimmedEmail) {
      nextErrors.email = t('auth.emailRequired', 'Vui lòng nhập địa chỉ email');
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      nextErrors.email = t('auth.emailInvalid', 'Địa chỉ email không đúng định dạng');
    }

    if (!password) {
      nextErrors.password = t('auth.passwordRequired', 'Vui lòng nhập mật khẩu');
    } else if (password.length < 6) {
      nextErrors.password = t('auth.passwordTooShort', 'Mật khẩu phải có ít nhất 6 ký tự');
    }

    if (!confirmPassword) {
      nextErrors.confirmPassword = t('auth.confirmPasswordRequired', 'Vui lòng xác nhận mật khẩu');
    } else if (confirmPassword !== password) {
      nextErrors.confirmPassword = t('auth.passwordMismatch', 'Mật khẩu xác nhận không khớp');
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleRegisterSubmit = async (event) => {
    event.preventDefault();
    if (pending) return;
    if (!validateRegister()) return;

    setError('');
    setInfoMessage('');
    setPending(true);

    try {
      const normalizedEmail = email.trim().toLowerCase();
      const fullName = `${firstName.trim()} ${lastName.trim()}`.trim();
      await signupApi({
        email: normalizedEmail,
        password,
        fullName,
        phone: phone.trim(),
      });

      setStep('otp');
      setOtp(['', '', '', '', '', '']);
      setResendCooldown(60);
      setInfoMessage(
        t('auth.otpSentTo', { email: normalizedEmail }) ||
        `Mã xác thực 6 chữ số đã được gửi tới ${normalizedEmail}`
      );
    } catch (err) {
      setError(
        getLocalizedErrorMessage(err) ||
        err?.response?.message ||
        err?.message ||
        'Đã có lỗi xảy ra khi tạo tài khoản. Vui lòng thử lại!'
      );
    } finally {
      setPending(false);
    }
  };

  const handleOtpChange = (index, value) => {
    const cleanVal = value.replace(/\D/g, '');
    if (!cleanVal) {
      const newOtp = [...otp];
      newOtp[index] = '';
      setOtp(newOtp);
      return;
    }

    const digit = cleanVal.slice(-1);
    const newOtp = [...otp];
    newOtp[index] = digit;
    setOtp(newOtp);

    if (index < 5 && digit) {
      otpInputsRef.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index, e) => {
    if (e.key === 'Backspace') {
      if (!otp[index] && index > 0) {
        otpInputsRef.current[index - 1]?.focus();
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      otpInputsRef.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      e.preventDefault();
      otpInputsRef.current[index + 1]?.focus();
    }
  };

  const handleOtpPaste = (e) => {
    e.preventDefault();
    const pastedData = e.clipboardData.getData('text').trim().replace(/\D/g, '');
    if (!pastedData) return;

    const digits = pastedData.slice(0, 6).split('');
    const newOtp = [...otp];
    digits.forEach((digit, idx) => {
      newOtp[idx] = digit;
    });
    setOtp(newOtp);

    const nextEmptyIndex = newOtp.findIndex((d) => !d);
    if (nextEmptyIndex !== -1) {
      otpInputsRef.current[nextEmptyIndex]?.focus();
    } else {
      otpInputsRef.current[5]?.focus();
    }
  };

  const handleOtpSubmit = async (event) => {
    event.preventDefault();
    if (pending) return;

    const otpCode = otp.join('');
    if (otpCode.length < 6) {
      setError('Vui lòng nhập đủ 6 chữ số mã OTP');
      return;
    }

    setError('');
    setInfoMessage('');
    setPending(true);

    try {
      const normalizedEmail = email.trim().toLowerCase();
      await verifyEmailApi({
        email: normalizedEmail,
        otp: otpCode,
      });

      setShowSuccessModal(true);
    } catch (err) {
      setError(
        getLocalizedErrorMessage(err) ||
        err?.response?.message ||
        err?.message ||
        'Mã OTP không hợp lệ hoặc đã hết hạn.'
      );
    } finally {
      setPending(false);
    }
  };

  const handleResendOtp = async () => {
    if (resendCooldown > 0 || pending) return;

    setError('');
    setInfoMessage('');
    setPending(true);

    try {
      const normalizedEmail = email.trim().toLowerCase();
      await resendOtpApi(normalizedEmail);
      setResendCooldown(60);
      setInfoMessage(`Đã gửi lại mã xác thực tới ${normalizedEmail}`);
    } catch (err) {
      setError(
        getLocalizedErrorMessage(err) ||
        err?.response?.message ||
        err?.message ||
        'Không thể gửi lại mã OTP lúc này.'
      );
    } finally {
      setPending(false);
    }
  };

  const handleSuccessRedirect = () => {
    setShowSuccessModal(false);
    if (onSubmit) {
      onSubmit({ email: email.trim().toLowerCase(), verified: true });
    } else if (onLogin) {
      onLogin();
    }
  };

  return (
    <div className="min-h-screen w-full flex bg-[#f8fafc] font-sans text-slate-800 antialiased selection:bg-[#00a3e0]/20 selection:text-[#00a3e0]">
      {/* =========================================================================
          LEFT PANEL: BRAND STORY (WAYVEE NAVY & OCEAN CYAN COLOR PALETTE)
          ========================================================================= */}
      <div className="hidden md:flex md:w-[48%] lg:w-[46%] xl:w-[44%] bg-gradient-to-b from-[#002d54] via-[#0b2545] to-[#041527] p-8 sm:p-12 lg:p-16 flex-col justify-between relative overflow-hidden select-none">
        
        {/* Subtle Ambient Glow */}
        <div className="absolute -top-24 -left-24 w-96 h-96 bg-[#00a3e0]/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute top-1/2 -right-32 w-80 h-80 bg-[#00a8e8]/10 rounded-full blur-3xl pointer-events-none" />

        {/* Top: Logo & Brand Name */}
        <div className="relative z-10 flex items-center gap-3">
          <div className="w-11 h-11 rounded-full bg-white p-2 flex items-center justify-center shadow-lg shadow-black/15 shrink-0">
            <img src={iconImg} alt="Wayvee Logo" className="w-full h-full object-contain" />
          </div>
          <span className="text-2xl font-black text-white tracking-tight">Wayvee</span>
        </div>

        {/* Center: Main Headline & 4 Feature Rows */}
        <div className="relative z-10 my-auto py-8">
          <h1 className="text-3xl lg:text-4xl xl:text-[42px] font-black text-white leading-[1.22] tracking-tight mb-8">
            Bắt đầu hành trình khám phá cùng Wayvee
          </h1>

          <div className="space-y-0 text-white/95">
            {/* Feature 1 */}
            <div className="flex items-center gap-4 py-4 border-t border-white/10">
              <div className="w-10 h-10 rounded-xl bg-[#00a3e0]/20 border border-[#00a3e0]/35 flex items-center justify-center text-[#38bdf8] shrink-0 shadow-xs">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
                </svg>
              </div>
              <span className="font-bold text-sm lg:text-[15px] text-white/90">
                Lập lịch trình thông minh với AI
              </span>
            </div>

            {/* Feature 2 */}
            <div className="flex items-center gap-4 py-4 border-t border-white/10">
              <div className="w-10 h-10 rounded-xl bg-[#00a3e0]/20 border border-[#00a3e0]/35 flex items-center justify-center text-[#38bdf8] shrink-0 shadow-xs">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </div>
              <span className="font-bold text-sm lg:text-[15px] text-white/90">
                Khám phá hàng nghìn địa điểm hot
              </span>
            </div>

            {/* Feature 3 */}
            <div className="flex items-center gap-4 py-4 border-t border-white/10">
              <div className="w-10 h-10 rounded-xl bg-[#00a3e0]/20 border border-[#00a3e0]/35 flex items-center justify-center text-[#38bdf8] shrink-0 shadow-xs">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <span className="font-bold text-sm lg:text-[15px] text-white/90">
                Tối ưu ngân sách &amp; thời gian di chuyển
              </span>
            </div>

            {/* Feature 4 */}
            <div className="flex items-center gap-4 py-4 border-t border-b border-white/10">
              <div className="w-10 h-10 rounded-xl bg-[#00a3e0]/20 border border-[#00a3e0]/35 flex items-center justify-center text-[#38bdf8] shrink-0 shadow-xs">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                </svg>
              </div>
              <span className="font-bold text-sm lg:text-[15px] text-white/90">
                Cộng đồng đánh giá địa điểm chân thực
              </span>
            </div>
          </div>
        </div>

        {/* Bottom: Stylized Ocean Waves & Coastal Travel Vector Illustration */}
        <div className="relative -mx-8 sm:-mx-12 lg:-mx-16 -mb-8 sm:-mb-12 lg:-mb-16 h-36 lg:h-44 pointer-events-none opacity-95 overflow-hidden">
          <svg className="w-full h-full object-cover" viewBox="0 0 500 160" preserveAspectRatio="none" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M0 110C120 75 240 125 380 90C440 75 480 85 500 95V160H0V110Z" fill="#061f38" />
            <path d="M0 128C80 115 180 145 280 122C360 102 450 132 500 124V160H0V128Z" fill="#003566" />
            <path d="M0 144C100 134 220 154 350 140C420 132 480 142 500 140V160H0V144Z" fill="#005b8e" />
            <path d="M0 152C140 146 260 158 380 150C440 146 480 152 500 152V160H0V152Z" fill="#00a3e0" opacity="0.3" />
            
            {/* Sailboat */}
            <g transform="translate(370, 72)">
              <path d="M0 14L8 18L16 14L14 17L2 17L0 14Z" fill="#f59e0b" />
              <path d="M8 2V14M8 2L15 12H8M8 4L2 12H8" stroke="#ffffff" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
            </g>

            {/* Coastal Coconut / Palm Trees */}
            <g transform="translate(40, 96)">
              <path d="M12 28C13 18 10 8 18 2" stroke="#04121d" strokeWidth="2.5" strokeLinecap="round" />
              <circle cx="18" cy="2" r="7" fill="#00a3e0" />
              <circle cx="23" cy="4" r="5" fill="#38bdf8" />
              <circle cx="13" cy="4" r="5" fill="#0284c7" />
            </g>
            <g transform="translate(110, 112)">
              <path d="M10 24C12 16 9 8 15 2" stroke="#04121d" strokeWidth="2" strokeLinecap="round" />
              <circle cx="15" cy="2" r="6" fill="#00a3e0" />
              <circle cx="19" cy="4" r="4.5" fill="#38bdf8" />
            </g>
            <g transform="translate(190, 122)">
              <path d="M10 20C11 14 9 7 14 2" stroke="#04121d" strokeWidth="1.8" strokeLinecap="round" />
              <circle cx="14" cy="2" r="5.5" fill="#0284c7" />
            </g>
            <g transform="translate(260, 120)">
              <path d="M10 22C12 15 9 7 15 2" stroke="#04121d" strokeWidth="1.8" strokeLinecap="round" />
              <circle cx="15" cy="2" r="6" fill="#00a3e0" />
            </g>
            <g transform="translate(440, 118)">
              <path d="M12 22C11 15 14 7 8 2" stroke="#04121d" strokeWidth="2" strokeLinecap="round" />
              <circle cx="8" cy="2" r="6.5" fill="#0284c7" />
            </g>
          </svg>
        </div>
      </div>

      {/* =========================================================================
          RIGHT PANEL: REGISTER / OTP FORM
          ========================================================================= */}
      <div className="flex-1 flex flex-col justify-between p-4 sm:p-8 lg:p-12 relative min-h-screen overflow-y-auto">
        
        {/* Top-Left: "← Về trang đầu" Back Button */}
        <div className="w-full max-w-[500px] mx-auto pt-2 sm:pt-4 flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white hover:bg-sky-50/70 text-[#002d54] hover:text-[#00a3e0] font-bold text-xs sm:text-sm border border-slate-200 shadow-2xs hover:shadow-xs transition-all cursor-pointer group"
          >
            <span className="transition-transform group-hover:-translate-x-0.5">←</span>
            <span>Về trang đầu</span>
          </button>

          {/* Small Mobile Brand Icon */}
          <div className="md:hidden flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-white shadow-xs p-1.5 flex items-center justify-center border border-slate-200">
              <img src={iconImg} alt="Wayvee" className="w-full h-full object-contain" />
            </div>
            <span className="font-black text-base text-[#002d54] tracking-tight">Wayvee</span>
          </div>
        </div>

        {/* Center: The Main Register / OTP Card */}
        <div className="my-auto py-6 flex justify-center items-center w-full">
          <div className="bg-white rounded-[32px] p-6 sm:p-9 shadow-xl shadow-slate-200/60 border border-slate-100 max-w-[500px] w-full">
            
            {step === 'register' ? (
              <>
                {/* Title & Subtitle */}
                <h2 className="text-2xl sm:text-3xl font-black text-[#002d54] tracking-tight">
                  Tạo tài khoản mới
                </h2>
                <p className="text-slate-500 text-xs sm:text-sm mt-1.5 mb-6 leading-relaxed">
                  Đăng ký tài khoản để khám phá và tạo chuyến đi cùng Wayvee.
                </p>

                {/* Error Banner */}
                {error && (
                  <div role="alert" className="mb-5 p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm font-semibold flex items-center gap-2">
                    <span className="text-base">⚠️</span>
                    <span>{error}</span>
                  </div>
                )}

                {/* Registration Form */}
                <form onSubmit={handleRegisterSubmit} noValidate className="space-y-4">
                  
                  {/* Row: First Name & Last Name */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label htmlFor="reg-first-name" className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-2">
                        Tên <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative rounded-2xl bg-[#f1f5f9] border border-slate-200/60 focus-within:border-[#00a3e0] focus-within:bg-white focus-within:ring-4 focus-within:ring-[#00a3e0]/15 flex items-center px-3.5 py-3 transition-all">
                        <svg className="w-4 h-4 text-slate-400 shrink-0 mr-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                        </svg>
                        <input
                          id="reg-first-name"
                          type="text"
                          autoComplete="given-name"
                          value={firstName}
                          onChange={(e) => setFirstName(e.target.value)}
                          placeholder="An"
                          className="w-full bg-transparent border-0 outline-none text-slate-900 text-sm placeholder:text-slate-400 font-medium"
                          required
                        />
                      </div>
                      {errors.firstName && (
                        <p className="text-rose-500 text-xs font-semibold mt-1.5">{errors.firstName}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="reg-last-name" className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-2">
                        Họ <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative rounded-2xl bg-[#f1f5f9] border border-slate-200/60 focus-within:border-[#00a3e0] focus-within:bg-white focus-within:ring-4 focus-within:ring-[#00a3e0]/15 flex items-center px-3.5 py-3 transition-all">
                        <svg className="w-4 h-4 text-slate-400 shrink-0 mr-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                        </svg>
                        <input
                          id="reg-last-name"
                          type="text"
                          autoComplete="family-name"
                          value={lastName}
                          onChange={(e) => setLastName(e.target.value)}
                          placeholder="Nguyễn Văn"
                          className="w-full bg-transparent border-0 outline-none text-slate-900 text-sm placeholder:text-slate-400 font-medium"
                          required
                        />
                      </div>
                      {errors.lastName && (
                        <p className="text-rose-500 text-xs font-semibold mt-1.5">{errors.lastName}</p>
                      )}
                    </div>
                  </div>

                  {/* Field: Email */}
                  <div>
                    <label htmlFor="reg-email" className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-2">
                      Địa chỉ Email <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative rounded-2xl bg-[#f1f5f9] border border-slate-200/60 focus-within:border-[#00a3e0] focus-within:bg-white focus-within:ring-4 focus-within:ring-[#00a3e0]/15 flex items-center px-4 py-3 transition-all">
                      <svg className="w-5 h-5 text-slate-400 shrink-0 mr-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                      </svg>
                      <input
                        id="reg-email"
                        type="email"
                        autoComplete="username"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="ten@gmail.com"
                        className="w-full bg-transparent border-0 outline-none text-slate-900 text-sm placeholder:text-slate-400 font-medium"
                        required
                      />
                    </div>
                    {errors.email && (
                      <p className="text-rose-500 text-xs font-semibold mt-1.5">{errors.email}</p>
                    )}
                  </div>

                  {/* Field: Phone (Optional) */}
                  <div>
                    <label htmlFor="reg-phone" className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-2">
                      Số điện thoại <span className="text-slate-400 font-normal lowercase">(tùy chọn)</span>
                    </label>
                    <div className="relative rounded-2xl bg-[#f1f5f9] border border-slate-200/60 focus-within:border-[#00a3e0] focus-within:bg-white focus-within:ring-4 focus-within:ring-[#00a3e0]/15 flex items-center px-4 py-3 transition-all">
                      <svg className="w-5 h-5 text-slate-400 shrink-0 mr-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                      </svg>
                      <input
                        id="reg-phone"
                        type="tel"
                        autoComplete="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="0912 345 678"
                        className="w-full bg-transparent border-0 outline-none text-slate-900 text-sm placeholder:text-slate-400 font-medium"
                      />
                    </div>
                  </div>

                  {/* Field: Password */}
                  <div>
                    <label htmlFor="reg-password" className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-2">
                      Mật khẩu <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative rounded-2xl bg-[#f1f5f9] border border-slate-200/60 focus-within:border-[#00a3e0] focus-within:bg-white focus-within:ring-4 focus-within:ring-[#00a3e0]/15 flex items-center px-4 py-3 transition-all">
                      <svg className="w-5 h-5 text-slate-400 shrink-0 mr-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                      </svg>
                      <input
                        id="reg-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Tối thiểu 6 ký tự"
                        className="w-full bg-transparent border-0 outline-none text-slate-900 text-sm placeholder:text-slate-400 font-medium pr-2"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="text-slate-400 hover:text-[#00a3e0] transition-colors cursor-pointer p-0.5 focus:outline-none"
                        title={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                        tabIndex="-1"
                      >
                        {showPassword ? (
                          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18" />
                          </svg>
                        ) : (
                          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                          </svg>
                        )}
                      </button>
                    </div>
                    {errors.password && (
                      <p className="text-rose-500 text-xs font-semibold mt-1.5">{errors.password}</p>
                    )}
                  </div>

                  {/* Field: Confirm Password */}
                  <div>
                    <label htmlFor="reg-confirm-password" className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-2">
                      Xác nhận mật khẩu <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative rounded-2xl bg-[#f1f5f9] border border-slate-200/60 focus-within:border-[#00a3e0] focus-within:bg-white focus-within:ring-4 focus-within:ring-[#00a3e0]/15 flex items-center px-4 py-3 transition-all">
                      <svg className="w-5 h-5 text-slate-400 shrink-0 mr-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                      </svg>
                      <input
                        id="reg-confirm-password"
                        type={showConfirmPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Nhập lại mật khẩu"
                        className="w-full bg-transparent border-0 outline-none text-slate-900 text-sm placeholder:text-slate-400 font-medium pr-2"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((prev) => !prev)}
                        className="text-slate-400 hover:text-[#00a3e0] transition-colors cursor-pointer p-0.5 focus:outline-none"
                        title={showConfirmPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                        tabIndex="-1"
                      >
                        {showConfirmPassword ? (
                          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18" />
                          </svg>
                        ) : (
                          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                          </svg>
                        )}
                      </button>
                    </div>
                    {errors.confirmPassword && (
                      <p className="text-rose-500 text-xs font-semibold mt-1.5">{errors.confirmPassword}</p>
                    )}
                  </div>

                  {/* Submit Button */}
                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={pending}
                      className="w-full py-4 rounded-2xl bg-[#00a3e0] hover:bg-[#0092ca] active:bg-[#0081b3] active:scale-[0.99] text-white font-extrabold text-base shadow-lg shadow-[#00a3e0]/30 hover:shadow-xl hover:shadow-[#00a3e0]/40 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      {pending ? (
                        <span className="flex items-center gap-2">
                          <svg className="w-5 h-5 animate-spin text-white" viewBox="0 0 24 24" fill="none">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                          </svg>
                          <span>Đang tạo tài khoản…</span>
                        </span>
                      ) : (
                        <>
                          <span>Tạo tài khoản</span>
                          <span className="text-lg leading-none font-bold">→</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Social Login Divider & Button */}
                  <div className="relative py-2 flex items-center justify-center">
                    <div className="absolute inset-0 flex items-center">
                      <div className="w-full border-t border-slate-200" />
                    </div>
                    <span className="relative bg-white px-3 text-xs text-slate-400 font-semibold uppercase tracking-wider">
                      hoặc
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => {
                      if (onGoogle) onGoogle();
                    }}
                    className="w-full py-3.5 px-4 rounded-2xl border border-slate-200 bg-white hover:bg-sky-50/40 hover:border-[#00a3e0]/40 active:scale-[0.99] text-slate-700 font-bold text-sm shadow-2xs flex items-center justify-center gap-3 transition-all cursor-pointer disabled:opacity-50"
                  >
                    <GoogleIcon />
                    <span>Tiếp tục với Google</span>
                  </button>
                </form>

                {/* Bottom: "Đã có tài khoản? Đăng nhập" */}
                <div className="text-center pt-6 text-xs sm:text-sm text-slate-600">
                  <span>Đã có tài khoản? </span>
                  <button
                    type="button"
                    onClick={onLogin}
                    className="font-bold text-[#00a3e0] hover:text-[#008ec4] hover:underline cursor-pointer transition-colors"
                  >
                    Đăng nhập
                  </button>
                </div>
              </>
            ) : (
              /* =================================================================
                 STEP 2: OTP VERIFICATION
                 ================================================================= */
              <>
                <div className="w-12 h-12 rounded-2xl bg-[#00a3e0]/15 text-[#00a3e0] flex items-center justify-center mb-4">
                  <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                  </svg>
                </div>

                <h2 className="text-2xl sm:text-3xl font-black text-[#002d54] tracking-tight">
                  Xác thực tài khoản
                </h2>
                <p className="text-slate-500 text-xs sm:text-sm mt-1.5 mb-6 leading-relaxed">
                  Mã OTP gồm 6 chữ số đã được gửi đến email <strong className="text-slate-800">{email}</strong>. Vui lòng nhập mã để hoàn tất đăng ký.
                </p>

                {/* Feedback Alerts */}
                {error && (
                  <div role="alert" className="mb-4 p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm font-semibold flex items-center gap-2">
                    <span className="text-base">⚠️</span>
                    <span>{error}</span>
                  </div>
                )}
                {infoMessage && (
                  <div role="status" className="mb-4 p-3.5 rounded-2xl bg-sky-50 border border-sky-200 text-sky-800 text-xs sm:text-sm font-semibold flex items-center gap-2">
                    <span className="text-base">ℹ️</span>
                    <span>{infoMessage}</span>
                  </div>
                )}

                <form onSubmit={handleOtpSubmit} noValidate className="space-y-6">
                  {/* OTP 6 Boxes */}
                  <div className="flex justify-between items-center gap-2 sm:gap-3" onPaste={handleOtpPaste}>
                    {otp.map((digit, idx) => (
                      <input
                        key={idx}
                        ref={(el) => (otpInputsRef.current[idx] = el)}
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        maxLength={1}
                        value={digit}
                        onChange={(e) => handleOtpChange(idx, e.target.value)}
                        onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                        className={`w-11 h-13 sm:w-13 sm:h-14 rounded-2xl bg-[#f1f5f9] border ${
                          digit ? 'border-[#00a3e0] bg-white text-[#002d54]' : 'border-slate-200/80 text-slate-800'
                        } focus:border-[#00a3e0] focus:bg-white focus:ring-4 focus:ring-[#00a3e0]/15 text-center text-2xl font-black outline-none transition-all`}
                        aria-label={`Chữ số ${idx + 1}`}
                        autoFocus={idx === 0}
                      />
                    ))}
                  </div>

                  {/* Submit OTP */}
                  <button
                    type="submit"
                    disabled={pending || otp.join('').length < 6}
                    className="w-full py-4 rounded-2xl bg-[#00a3e0] hover:bg-[#0092ca] active:bg-[#0081b3] active:scale-[0.99] text-white font-extrabold text-base shadow-lg shadow-[#00a3e0]/30 hover:shadow-xl hover:shadow-[#00a3e0]/40 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {pending ? (
                      <span className="flex items-center gap-2">
                        <svg className="w-5 h-5 animate-spin text-white" viewBox="0 0 24 24" fill="none">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                        </svg>
                        <span>Đang xác thực…</span>
                      </span>
                    ) : (
                      <>
                        <span>Xác nhận &amp; Kích hoạt</span>
                        <span className="text-lg leading-none font-bold">→</span>
                      </>
                    )}
                  </button>

                  {/* Resend OTP & Back Action */}
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 text-xs">
                    <button
                      type="button"
                      onClick={handleResendOtp}
                      disabled={resendCooldown > 0 || pending}
                      className="font-bold text-[#00a3e0] hover:text-[#008ec4] hover:underline cursor-pointer disabled:text-slate-400 disabled:no-underline transition-colors"
                    >
                      {resendCooldown > 0
                        ? `Gửi lại mã sau ${resendCooldown}s`
                        : 'Không nhận được mã? Gửi lại OTP'}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setStep('register');
                        setError('');
                        setInfoMessage('');
                      }}
                      className="text-slate-500 hover:text-slate-800 hover:underline cursor-pointer transition-colors"
                    >
                      ← Đổi email khác
                    </button>
                  </div>
                </form>

                {/* Bottom link to login */}
                <div className="text-center pt-6 text-xs sm:text-sm text-slate-600 border-t border-slate-100 mt-6">
                  <span>Đã có tài khoản? </span>
                  <button
                    type="button"
                    onClick={onLogin}
                    className="font-bold text-[#00a3e0] hover:text-[#008ec4] hover:underline cursor-pointer transition-colors"
                  >
                    Đăng nhập
                  </button>
                </div>
              </>
            )}

          </div>
        </div>

        {/* Bottom space filler for symmetric balance */}
        <div className="w-full max-w-[500px] mx-auto pb-2 text-center text-xs text-slate-400">
          © {new Date().getFullYear()} Wayvee Travel System. Mọi quyền được bảo lưu.
        </div>

      </div>

      {/* =========================================================================
          SUCCESS POPUP MODAL
          ========================================================================= */}
      {showSuccessModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-[32px] p-8 sm:p-10 max-w-md w-full shadow-2xl border border-slate-100 text-center animate-scale-up">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-5 shadow-sm">
              <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            </div>

            <h3 className="text-2xl font-black text-[#002d54] tracking-tight mb-2">
              Đăng ký thành công!
            </h3>
            <p className="text-slate-500 text-sm leading-relaxed mb-8">
              Tài khoản của bạn đã được kích hoạt thành công. Vui lòng đăng nhập để bắt đầu trải nghiệm các tính năng tuyệt vời của Wayvee.
            </p>

            <button
              type="button"
              onClick={handleSuccessRedirect}
              autoFocus
              className="w-full py-4 rounded-2xl bg-[#00a3e0] hover:bg-[#0092ca] active:scale-[0.99] text-white font-extrabold text-base shadow-lg shadow-[#00a3e0]/30 hover:shadow-xl transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              <span>Đăng nhập ngay</span>
              <span className="text-lg leading-none font-bold">→</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
      <path
        fill="#4285F4"
        d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.9c1.7-1.57 2.7-3.88 2.7-6.62z"
      />
      <path
        fill="#34A853"
        d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.9-2.26c-.8.54-1.84.86-3.06.86-2.35 0-4.34-1.59-5.05-3.72H.9v2.33A9 9 0 0 0 9 18z"
      />
      <path
        fill="#FBBC05"
        d="M3.95 10.7A5.4 5.4 0 0 1 3.67 9c0-.59.1-1.17.28-1.7V4.97H.9A9 9 0 0 0 0 9c0 1.45.35 2.83.9 4.03l3.05-2.33z"
      />
      <path
        fill="#EA4335"
        d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58C13.47.9 11.43 0 9 0A9 9 0 0 0 .9 4.97L3.95 7.3C4.66 5.17 6.65 3.58 9 3.58z"
      />
    </svg>
  );
}
