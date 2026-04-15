// Barrel export do design system — SEMPRE importe de @/shared/ui
// NUNCA importe diretamente de @/shared/ui/primitives/*

// Primitivos (shadcn/ui)
export { Button, buttonVariants } from "./primitives/button";
export type { ButtonProps } from "./primitives/button";
export {
  Card,
  CardHeader,
  CardFooter,
  CardTitle,
  CardDescription,
  CardContent,
} from "./primitives/card";
export { Input } from "./primitives/input";
export type { InputProps } from "./primitives/input";
export { Label } from "./primitives/label";
export { Separator } from "./primitives/separator";

// Componentes do sistema
export { ThemeToggle } from "./components/ThemeToggle";

// Layouts
export { AppLayout } from "./layout/AppLayout";
export { PublicLayout } from "./layout/PublicLayout";
