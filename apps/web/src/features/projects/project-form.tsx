import {
  CATEGORIES,
  CATEGORY_LABELS,
  centsToMoneyInput,
  COMPONENT_ACTION_LABELS,
  COMPONENT_ACTIONS,
  LINE_ITEM_KIND_LABELS,
  LINE_ITEM_KINDS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHODS,
  TAX_TREATMENT_LABELS,
  TAX_TREATMENTS,
  WARRANTY_KIND_LABELS,
  WARRANTY_KINDS,
  parseMoneyToCents,
  ProjectInputSchema,
  type Category,
  type Component,
  type ProjectDetail,
  type ProjectInput,
  type ProjectInputForm,
  type Room,
  type Vendor,
} from '@app/shared';
import { useForm } from '@tanstack/react-form';
import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import {
  CheckboxField,
  FormError,
  SelectField,
  TextareaField,
  TextField,
} from '@/components/form-field';
import { Panel } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { formatMoney, plural, todayIso } from '@/lib/format';
import { asText } from '@/lib/form';
import { QuickAdd } from './quick-add';

export interface ProjectFormProps {
  /** The project being edited; omit to log new work. */
  project?: ProjectDetail;
  rooms: readonly Room[];
  vendors: readonly Vendor[];
  components: readonly Component[];
  onSubmit: (values: ProjectInput) => Promise<unknown>;
  onCancel: () => void;
  onCreateRoom: (name: string) => Promise<Room>;
  onCreateVendor: (name: string) => Promise<Vendor>;
  onCreateComponent: (input: {
    name: string;
    category: Category;
    roomId: number | null;
  }) => Promise<Component>;
}

function initialValues(project: ProjectDetail | undefined): ProjectInputForm {
  if (!project) {
    return {
      title: '',
      category: 'other',
      completedOn: todayIso(),
      dateApproximate: false,
      invoiceDate: '',
      roomId: '',
      vendorId: '',
      costCents: '',
      costEstimated: false,
      amountPaidCents: '',
      paymentMethod: '',
      invoiceNumber: '',
      invoiceUrl: '',
      noInvoice: false,
      warranty: '',
      notes: '',
      components: [],
      lineItems: [],
      warranties: [],
      servicePlanId: '',
      planVisit: false,
      taxTreatment: '',
    };
  }
  return {
    title: project.title,
    category: project.category,
    completedOn: project.completedOn,
    dateApproximate: project.dateApproximate,
    invoiceDate: project.invoiceDate ?? '',
    roomId: project.room?.id ?? '',
    vendorId: project.vendor?.id ?? '',
    costCents: centsToMoneyInput(project.costCents),
    costEstimated: project.costEstimated,
    amountPaidCents: centsToMoneyInput(project.amountPaidCents),
    paymentMethod: project.paymentMethod ?? '',
    invoiceNumber: project.invoiceNumber ?? '',
    invoiceUrl: project.invoiceUrl ?? '',
    noInvoice: project.noInvoice,
    warranty: project.warranty ?? '',
    notes: project.notes ?? '',
    components: project.components.map((c) => ({ componentId: c.id, action: c.action })),
    lineItems: project.lineItems.map((item) => ({
      kind: item.kind,
      description: item.description,
      quantity: item.quantity ?? '',
      amountCents: centsToMoneyInput(item.amountCents),
    })),
    warranties: project.warranties.map((w) => ({
      kind: w.kind,
      expiresOn: w.expiresOn ?? '',
      lifetime: w.lifetime,
      note: w.note ?? '',
      componentId: w.component?.id ?? '',
    })),
    // Found again from the vendor and date when saved.
    servicePlanId: '',
    planVisit: project.planVisit,
    taxTreatment: project.taxTreatment ?? '',
  };
}

/** Logs work or edits it: what, when, where, who, what it cost, and what it replaced. */
export function ProjectForm({
  project,
  rooms,
  vendors,
  components,
  onSubmit,
  onCancel,
  onCreateRoom,
  onCreateVendor,
  onCreateComponent,
}: ProjectFormProps) {
  const [submitError, setSubmitError] = useState<unknown>(null);
  const form = useForm({
    defaultValues: initialValues(project),
    validators: { onSubmit: ProjectInputSchema },
    onSubmit: async ({ value }) => {
      setSubmitError(null);
      try {
        await onSubmit(ProjectInputSchema.parse(value));
      } catch (error) {
        setSubmitError(error);
      }
    },
  });

  return (
    <form
      noValidate
      className="flex flex-col gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <Panel title="What was done">
        <form.Field name="title">
          {(field) => (
            <TextField
              field={field}
              id="project-title"
              label="Title"
              placeholder="e.g. Replaced the water heater"
            />
          )}
        </form.Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <form.Field name="completedOn">
              {(field) => (
                <TextField
                  field={field}
                  id="project-date"
                  label="Date"
                  type="date"
                  hint="When the work was done."
                />
              )}
            </form.Field>
            <form.Field name="dateApproximate">
              {(field) => (
                <CheckboxField
                  field={field}
                  id="project-date-approximate"
                  label="Approximate (a best guess)"
                />
              )}
            </form.Field>
          </div>
          <form.Field name="category">
            {(field) => (
              <SelectField field={field} id="project-category" label="Category">
                {CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {CATEGORY_LABELS[category]}
                  </option>
                ))}
              </SelectField>
            )}
          </form.Field>
          <form.Field name="roomId">
            {(field) => (
              <div className="flex flex-col gap-1.5">
                <SelectField field={field} id="project-room" label="Room">
                  <option value="">No particular room</option>
                  {rooms.map((room) => (
                    <option key={room.id} value={room.id}>
                      {room.name}
                    </option>
                  ))}
                </SelectField>
                <QuickAdd
                  noun="room"
                  onAdd={async (name) => field.handleChange((await onCreateRoom(name)).id)}
                />
              </div>
            )}
          </form.Field>
          <form.Field name="vendorId">
            {(field) => (
              <div className="flex flex-col gap-1.5">
                <SelectField field={field} id="project-vendor" label="Vendor">
                  <option value="">None / did it ourselves</option>
                  {vendors.map((vendor) => (
                    <option key={vendor.id} value={vendor.id}>
                      {vendor.name}
                    </option>
                  ))}
                </SelectField>
                <QuickAdd
                  noun="vendor"
                  onAdd={async (name) => field.handleChange((await onCreateVendor(name)).id)}
                />
              </div>
            )}
          </form.Field>
        </div>
      </Panel>

      <Panel title="Cost and invoice">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <form.Field name="costCents">
            {(field) => (
              <TextField
                field={field}
                id="project-cost"
                label="Total cost"
                inputMode="decimal"
                placeholder="0.00"
              />
            )}
          </form.Field>
          <form.Field name="invoiceNumber">
            {(field) => <TextField field={field} id="project-invoice" label="Invoice number" />}
          </form.Field>
          <form.Field name="invoiceDate">
            {(field) => (
              <TextField
                field={field}
                id="project-invoice-date"
                label="Invoice date"
                type="date"
                hint="If it differs from the date of the work."
              />
            )}
          </form.Field>
          <form.Field name="warranty">
            {(field) => (
              <TextField
                field={field}
                id="project-warranty"
                label="Warranty"
                placeholder="e.g. 10-year parts"
              />
            )}
          </form.Field>
        </div>
        <div className="grid items-end gap-4 sm:grid-cols-[minmax(0,1fr)_auto]">
          <form.Field name="invoiceUrl">
            {(field) => (
              <TextField
                field={field}
                id="project-invoice-url"
                label="Invoice link"
                type="url"
                placeholder="https://drive.google.com/…"
                hint="Where the invoice is kept, such as its Google Drive file."
              />
            )}
          </form.Field>
          <form.Field name="noInvoice">
            {(field) => (
              <CheckboxField
                field={field}
                id="project-no-invoice"
                label="No invoice (the contractor didn’t give one)"
                className="sm:mb-7"
              />
            )}
          </form.Field>
        </div>

        <div className="grid items-end gap-4 sm:grid-cols-[1fr_1fr_auto_auto]">
          {project && project.paymentCount > 0 ? (
            <p className="text-muted-foreground text-sm sm:col-span-2 sm:mb-5">
              Paid {formatMoney(project.amountPaidCents)}, from{' '}
              {plural(project.paymentCount, 'payment')} recorded on the job’s page.
            </p>
          ) : (
            <>
              <form.Field name="amountPaidCents">
                {(field) => (
                  <TextField
                    field={field}
                    id="project-paid"
                    label="Amount paid"
                    inputMode="decimal"
                    hint="Leave empty if it was paid in full."
                  />
                )}
              </form.Field>
              <form.Field name="paymentMethod">
                {(field) => (
                  <SelectField
                    field={field}
                    id="project-payment-method"
                    label="Paid by"
                    className="sm:mb-5"
                  >
                    <option value="">Not recorded</option>
                    {PAYMENT_METHODS.map((method) => (
                      <option key={method} value={method}>
                        {PAYMENT_METHOD_LABELS[method]}
                      </option>
                    ))}
                  </SelectField>
                )}
              </form.Field>
            </>
          )}
          <form.Field name="costEstimated">
            {(field) => (
              <CheckboxField
                field={field}
                id="project-cost-estimated"
                label="Total is an estimate"
                className="sm:mb-5"
              />
            )}
          </form.Field>
          <form.Field name="taxTreatment">
            {(field) => (
              <SelectField
                field={field}
                id="project-tax-treatment"
                label="If rented: tax treatment"
                className="sm:mb-5"
              >
                <option value="">Not a rental, or not decided</option>
                {TAX_TREATMENTS.map((treatment) => (
                  <option key={treatment} value={treatment}>
                    {TAX_TREATMENT_LABELS[treatment]}
                  </option>
                ))}
              </SelectField>
            )}
          </form.Field>
          <form.Field name="planVisit">
            {(field) => (
              <CheckboxField
                field={field}
                id="project-plan-visit"
                label="Used an included service plan visit"
                className="sm:mb-5"
              />
            )}
          </form.Field>
        </div>

        <form.Field name="lineItems" mode="array">
          {(items) => (
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-sm font-medium">Line items (optional)</legend>
              <p className="text-muted-foreground -mt-1 mb-1 text-xs">
                Tax and fees add to the total; a discount or credit takes it off (enter the amount
                as it’s printed).
              </p>
              {(items.state.value ?? []).map((_item, index) => (
                <div
                  key={index}
                  className="grid grid-cols-[7rem_minmax(0,1fr)_4.5rem_7rem_auto] items-start gap-2"
                >
                  <form.Field name={`lineItems[${index}].kind`}>
                    {(field) => (
                      <SelectField field={field} id={`line-${index}-kind`} label="Kind">
                        {LINE_ITEM_KINDS.map((kind) => (
                          <option key={kind} value={kind}>
                            {LINE_ITEM_KIND_LABELS[kind]}
                          </option>
                        ))}
                      </SelectField>
                    )}
                  </form.Field>
                  <form.Field name={`lineItems[${index}].description`}>
                    {(field) => (
                      <TextField
                        field={field}
                        id={`line-${index}-description`}
                        label={`Line ${index + 1} description`}
                      />
                    )}
                  </form.Field>
                  <form.Field name={`lineItems[${index}].quantity`}>
                    {(field) => (
                      <TextField field={field} id={`line-${index}-quantity`} label="Qty" />
                    )}
                  </form.Field>
                  <form.Field name={`lineItems[${index}].amountCents`}>
                    {(field) => (
                      <TextField
                        field={field}
                        id={`line-${index}-amount`}
                        label="Amount"
                        inputMode="decimal"
                      />
                    )}
                  </form.Field>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="mt-5.5"
                    aria-label={`Remove line ${index + 1}`}
                    onClick={() => items.removeValue(index)}
                  >
                    <Trash2 aria-hidden />
                  </Button>
                </div>
              ))}
              <form.Subscribe
                selector={(state) => [state.values.lineItems, state.values.costCents] as const}
              >
                {([lines, cost]) => <LineItemsTotal lines={lines ?? []} cost={cost} />}
              </form.Subscribe>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="self-start"
                onClick={() =>
                  items.pushValue({ kind: 'item', description: '', quantity: '', amountCents: '' })
                }
              >
                <Plus aria-hidden />
                Add line item
              </Button>
            </fieldset>
          )}
        </form.Field>
      </Panel>

      <Panel title="Components">
        <p className="text-muted-foreground -mt-2 text-sm">
          The parts of the house this work replaced, installed, repaired or serviced. Each one keeps
          its own history.
        </p>
        <form.Field name="components" mode="array">
          {(links) => (
            <div className="flex flex-col gap-2">
              {(links.state.value ?? []).map((_link, index) => (
                <div key={index} className="grid grid-cols-[1fr_9rem_auto] items-start gap-2">
                  <form.Field name={`components[${index}].componentId`}>
                    {(field) => (
                      <SelectField
                        field={field}
                        id={`component-${index}`}
                        label={`Component ${index + 1}`}
                      >
                        <option value="">Choose a component</option>
                        {components.map((component) => (
                          <option key={component.id} value={component.id}>
                            {component.name}
                            {component.room ? ` (${component.room.name})` : ''}
                          </option>
                        ))}
                      </SelectField>
                    )}
                  </form.Field>
                  <form.Field name={`components[${index}].action`}>
                    {(field) => (
                      <SelectField
                        field={field}
                        id={`component-${index}-action`}
                        label="What was done"
                      >
                        {COMPONENT_ACTIONS.map((action) => (
                          <option key={action} value={action}>
                            {COMPONENT_ACTION_LABELS[action]}
                          </option>
                        ))}
                      </SelectField>
                    )}
                  </form.Field>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="mt-5.5"
                    aria-label={`Remove component ${index + 1}`}
                    onClick={() => links.removeValue(index)}
                  >
                    <Trash2 aria-hidden />
                  </Button>
                </div>
              ))}
              <form.Subscribe
                selector={(state) => (state.fieldMeta.components?.errors.length ?? 0) > 0}
              >
                {(hasError) =>
                  hasError ? (
                    <p className="text-destructive text-sm">List each component once</p>
                  ) : null
                }
              </form.Subscribe>
              <div className="flex flex-wrap items-center gap-4">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={components.length === 0}
                  onClick={() => links.pushValue({ componentId: '', action: 'replaced' })}
                >
                  <Plus aria-hidden />
                  Add a component
                </Button>
                <QuickAdd
                  noun="component"
                  onAdd={async (name) => {
                    const { category, roomId } = form.state.values;
                    const created = await onCreateComponent({
                      name,
                      category: CATEGORIES.find((c) => c === category) ?? 'other',
                      roomId: typeof roomId === 'number' ? roomId : Number(roomId) || null,
                    });
                    links.pushValue({ componentId: created.id, action: 'replaced' });
                  }}
                />
              </div>
            </div>
          )}
        </form.Field>
      </Panel>

      <Panel title="Warranties">
        <form.Field name="warranties" mode="array">
          {(warranties) => (
            <div className="flex flex-col gap-3">
              {(warranties.state.value ?? []).map((_warranty, index) => (
                <div
                  key={index}
                  className="grid items-start gap-2 rounded-lg border p-3 sm:grid-cols-[8rem_10rem_auto_minmax(0,1fr)_auto]"
                >
                  <form.Field name={`warranties[${index}].kind`}>
                    {(field) => (
                      <SelectField
                        field={field}
                        id={`warranty-${index}-kind`}
                        label={`Warranty ${index + 1}`}
                      >
                        {WARRANTY_KINDS.map((kind) => (
                          <option key={kind} value={kind}>
                            {WARRANTY_KIND_LABELS[kind]}
                          </option>
                        ))}
                      </SelectField>
                    )}
                  </form.Field>
                  <form.Field name={`warranties[${index}].expiresOn`}>
                    {(field) => (
                      <TextField
                        field={field}
                        id={`warranty-${index}-ends`}
                        label="Ends"
                        type="date"
                      />
                    )}
                  </form.Field>
                  <form.Field name={`warranties[${index}].lifetime`}>
                    {(field) => (
                      <CheckboxField
                        field={field}
                        id={`warranty-${index}-lifetime`}
                        label="Lifetime"
                        className="sm:mt-5.5"
                      />
                    )}
                  </form.Field>
                  <form.Field name={`warranties[${index}].componentId`}>
                    {(field) => (
                      <SelectField field={field} id={`warranty-${index}-component`} label="Covers">
                        <option value="">The whole job</option>
                        {components.map((component) => (
                          <option key={component.id} value={component.id}>
                            {component.name}
                          </option>
                        ))}
                      </SelectField>
                    )}
                  </form.Field>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="sm:mt-5.5"
                    aria-label={`Remove warranty ${index + 1}`}
                    onClick={() => warranties.removeValue(index)}
                  >
                    <Trash2 aria-hidden />
                  </Button>
                  <form.Field name={`warranties[${index}].note`}>
                    {(field) => (
                      <TextField
                        field={field}
                        id={`warranty-${index}-note`}
                        label="Note"
                        placeholder="e.g. Registered with the manufacturer"
                        className="sm:col-span-5"
                      />
                    )}
                  </form.Field>
                </div>
              ))}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="self-start"
                onClick={() =>
                  warranties.pushValue({
                    kind: 'parts',
                    expiresOn: '',
                    lifetime: false,
                    note: '',
                    componentId: '',
                  })
                }
              >
                <Plus aria-hidden />
                Add a warranty
              </Button>
            </div>
          )}
        </form.Field>
      </Panel>

      <Panel title="Notes">
        <form.Field name="notes">
          {(field) => (
            <TextareaField
              field={field}
              id="project-notes"
              label="Notes (optional)"
              hint="Quotes you compared, model numbers, things to remember next time."
              rows={4}
            />
          )}
        </form.Field>
      </Panel>

      <FormError error={submitError} />
      <div className="flex gap-2">
        <form.Subscribe selector={(state) => state.isSubmitting}>
          {(isSubmitting) => (
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Saving…' : project ? 'Save changes' : 'Save to timeline'}
            </Button>
          )}
        </form.Subscribe>
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

/** "Line items add up to $1,234.50" (and whether that matches the total). */
function LineItemsTotal({
  lines,
  cost,
}: {
  lines: readonly { kind?: unknown; amountCents?: unknown }[];
  cost: unknown;
}) {
  const amounts = lines.map((line) => {
    const amount = parseMoneyToCents(asText(line.amountCents));
    // Discounts and credits are saved as negative, however they were typed.
    return line.kind === 'discount' || line.kind === 'credit' ? -Math.abs(amount) : amount;
  });
  if (amounts.length === 0 || amounts.some((amount) => Number.isNaN(amount))) return null;
  const sum = amounts.reduce((a, b) => a + b, 0);
  const total = parseMoneyToCents(asText(cost));
  return (
    <p className="text-muted-foreground text-sm">
      Line items add up to <strong className="text-foreground">{formatMoney(sum)}</strong>
      {!Number.isNaN(total) && total !== sum ? ` (total cost is ${formatMoney(total)})` : null}
    </p>
  );
}
