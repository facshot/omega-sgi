import { TenantWizard } from './_components/tenant-wizard';

export default function NewTenantPage() {
  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-lg font-semibold text-neutral-100">Nuevo restaurante</h1>
        <p className="text-sm text-neutral-500">Datos del local, del dueño, y las primeras mesas.</p>
      </div>
      <TenantWizard />
    </div>
  );
}
