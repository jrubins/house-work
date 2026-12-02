import { useSuspenseQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { EmptyState, PageHeader, Panel } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { canEdit, useCurrentHome } from '@/features/homes/current-home';
import {
  useCreateVendor,
  useDeleteVendor,
  useUpdateVendor,
  vendorsQueryOptions,
} from '@/features/vendors/queries';
import { VendorCard } from '@/features/vendors/vendor-card';
import { VendorForm } from '@/features/vendors/vendor-form';

export function VendorsPage() {
  const home = useCurrentHome();
  const { data: vendors } = useSuspenseQuery(vendorsQueryOptions(home.id));
  const createVendor = useCreateVendor(home.id);
  const updateVendor = useUpdateVendor(home.id);
  const deleteVendor = useDeleteVendor(home.id);
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const editable = canEdit(home.role);

  return (
    <>
      <PageHeader
        title="Vendors"
        description="The people and companies who’ve worked on the house."
        actions={
          editable && !adding ? (
            <Button onClick={() => setAdding(true)}>
              <Plus aria-hidden />
              Add a vendor
            </Button>
          ) : null
        }
      />
      {adding ? (
        <Panel title="Add a vendor">
          <VendorForm
            onSubmit={async (values) => {
              await createVendor.mutateAsync(values);
              setAdding(false);
            }}
            onCancel={() => setAdding(false)}
          />
        </Panel>
      ) : null}
      {vendors.length === 0 ? (
        <EmptyState>No vendors yet. They’re added as you log work, or here.</EmptyState>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {vendors.map((vendor) =>
            editingId === vendor.id ? (
              <div
                key={vendor.id}
                className="bg-card flex flex-col gap-3 rounded-xl border p-4 sm:col-span-2"
              >
                <VendorForm
                  vendor={vendor}
                  onSubmit={async (values) => {
                    await updateVendor.mutateAsync({ id: vendor.id, input: values });
                    setEditingId(null);
                  }}
                  onCancel={() => setEditingId(null)}
                />
                <Button
                  variant="link"
                  size="sm"
                  className="text-destructive h-auto self-start p-0"
                  onClick={() => {
                    if (
                      !window.confirm(
                        `Delete ${vendor.name}? Their projects stay, without a vendor.`,
                      )
                    )
                      return;
                    void deleteVendor.mutateAsync(vendor.id).then(() => setEditingId(null));
                  }}
                >
                  Delete vendor
                </Button>
              </div>
            ) : (
              <VendorCard
                key={vendor.id}
                vendor={vendor}
                onEdit={editable ? () => setEditingId(vendor.id) : undefined}
              />
            ),
          )}
        </div>
      )}
    </>
  );
}
