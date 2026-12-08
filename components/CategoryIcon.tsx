import {
  Construction,
  Droplets,
  Lightbulb,
  Route,
  Trash2,
  Trees,
  Waves,
  type LucideProps,
} from "lucide-react";

const ICON_MAP: Record<string, React.ComponentType<LucideProps>> = {
  Route,
  Construction,
  Lightbulb,
  Droplets,
  Waves,
  Trash2,
  Trees,
};

interface CategoryIconProps extends LucideProps {
  name: string;
}

export function CategoryIcon({ name, ...props }: CategoryIconProps) {
  const Icon = ICON_MAP[name] ?? Construction;
  return <Icon {...props} aria-hidden="true" />;
}
