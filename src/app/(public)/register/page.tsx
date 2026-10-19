import { RegisterClinicFlow } from "@/features/auth/components/RegisterClinicFlow";

export default function RegisterPage() {
  return <RegisterClinicFlow copyrightYear={new Date().getFullYear()} />;
}
