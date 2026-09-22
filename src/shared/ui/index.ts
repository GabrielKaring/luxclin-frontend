// Barrel export do design system — SEMPRE importe de @/shared/ui
// NUNCA importe diretamente de @/shared/ui/primitives/*

// Primitivos base (shadcn/ui)
export { Button, buttonVariants } from "./primitives/button";
export type { ButtonProps } from "./primitives/button";
export {
  Card,
  CARD_FRAME,
  CardHeader,
  CardFooter,
  CardTitle,
  CardDescription,
  CardContent,
} from "./primitives/card";
export { Checkbox } from "./primitives/checkbox";
export { Input } from "./primitives/input";
export { Label } from "./primitives/label";
export { Separator } from "./primitives/separator";
export { Avatar, AvatarImage, AvatarFallback } from "./primitives/avatar";
export {
  Sheet,
  SheetPortal,
  SheetOverlay,
  SheetTrigger,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetFooter,
  SheetTitle,
  SheetDescription,
} from "./primitives/sheet";
export {
  Dialog,
  DialogTrigger,
  DialogPortal,
  DialogClose,
  DialogOverlay,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "./primitives/dialog";
export {
  Select,
  SelectGroup,
  SelectValue,
  SelectTrigger,
  SelectContent,
  SelectLabel,
  SelectItem,
  SelectSeparator,
} from "./primitives/select";
export { Tabs, TabsList, TabsTrigger, TabsContent } from "./primitives/tabs";
export { LuxSegmentedControl } from "./primitives/lux-segmented-control";
export { Textarea } from "./primitives/textarea";

// Primitivos Luxclin (Design System)
export { LuxBadge } from "./primitives/lux-badge";
export type { LuxBadgeVariant } from "./primitives/lux-badge";
export { LuxStatCard } from "./primitives/lux-stat-card";
export { LuxPageHeader } from "./primitives/lux-page-header";
export { LuxPeriodPicker } from "./primitives/lux-period-picker";
export { LuxEmptyState } from "./primitives/lux-empty-state";
export { LuxTable, LuxTh, LuxTr, LuxTd } from "./primitives/lux-table";
export { LuxToggle } from "./primitives/lux-toggle";
export { LuxPagination } from "./primitives/lux-pagination";
export {
  LuxSkeleton,
  LuxStatCardSkeleton,
  LuxLinesSkeleton,
  LuxListSkeleton,
  LuxCardGridSkeleton,
  LuxTableSkeleton,
} from "./primitives/lux-skeleton";
export { LuxAccessDenied } from "./primitives/lux-access-denied";
export { LuxLoadFailed, LuxRetryButton } from "./primitives/lux-load-failed";
export { LuxProfileUnavailable } from "./primitives/lux-profile-unavailable";
export { LuxAccessUnconfirmed } from "./primitives/lux-access-unconfirmed";
export { LuxAvatar, avatarColor } from "./primitives/lux-avatar";
export { LuxFileDropzone } from "./primitives/lux-file-dropzone";
export { LuxSignedImage } from "./primitives/lux-signed-image";
export { LuxPhotoLightbox } from "./primitives/lux-photo-lightbox";
export { LuxConfirmDialog } from "./primitives/lux-confirm-dialog";
export { LuxSuggestInput } from "./primitives/lux-suggest-input";
export type { LuxSuggestInputProps } from "./primitives/lux-suggest-input";
// Os primitives de gráfico ficam em ./charts, fora deste barrel: pelo import
// estático, o recharts entraria no bundle de toda tela do app.

// Componentes do Design System Luxclin
export { LuxStatusBadge, statusLabel } from "./components/StatusBadge";
export type { AppointmentStatus } from "./components/StatusBadge";
export { LuxAppointmentCard, statusSwatchColors } from "./components/AppointmentCard";
export { LuxAppointmentBlock } from "./components/AppointmentCard/AppointmentBlock";
export { LuxReviewMarker } from "./components/ReviewMarker";
export { LuxConflictBanner } from "./components/ConflictBanner";
export { LuxDrawer } from "./components/Drawer";
export { ControlledSelect } from "./components/ControlledSelect";
export { NativeSelect } from "./components/NativeSelect";
export { LuxPatientIdentityCard } from "./components/PatientIdentityCard";

// Componentes do sistema
export { ThemeToggle } from "./components/ThemeToggle";
export { LuxclinMark, LuxclinWordmark } from "./components/LuxclinLogo";

// Layouts
export { AppLayout } from "./layout/AppLayout";
export { PortalLayout } from "./layout/PortalLayout";
export { PublicLayout } from "./layout/PublicLayout";
export { Sidebar } from "./layout/AppLayout/Sidebar";
export { TopBar } from "./layout/AppLayout/TopBar";
export { NavLink } from "./layout/AppLayout/NavLink";
