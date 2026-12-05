import type { ClientInfo } from '../core/invoice';

interface ClientFormProps {
  client: ClientInfo;
  errors: Record<string, string>;
  onChange: (next: ClientInfo) => void;
}

export function ClientForm({ client, errors, onChange }: ClientFormProps) {
  function updateField<K extends keyof ClientInfo>(
    field: K,
    value: ClientInfo[K]
  ) {
    onChange({ ...client, [field]: value });
  }

  return (
    <section class="editor-section" aria-labelledby="heading-client">
      <h2 id="heading-client" class="section-title">
        Bill To (Client)
      </h2>

      <div class="form-grid">
        <div class="field full-width">
          <label for="client-name">Client Name *</label>
          <input
            id="client-name"
            type="text"
            value={client.name}
            placeholder="e.g. Narmada Retail Systems"
            onInput={(e) =>
              updateField('name', (e.currentTarget as HTMLInputElement).value)
            }
          />
          {errors['client.name'] && (
            <span class="field-error">{errors['client.name']}</span>
          )}
        </div>

        <div class="field full-width">
          <label for="client-address">Address</label>
          <textarea
            id="client-address"
            rows={2}
            value={client.address}
            placeholder="Client billing address"
            onInput={(e) =>
              updateField(
                'address',
                (e.currentTarget as HTMLTextAreaElement).value
              )
            }
          />
        </div>

        <div class="field">
          <label for="client-email">Email</label>
          <input
            id="client-email"
            type="email"
            value={client.email}
            placeholder="billing@client.com"
            onInput={(e) =>
              updateField('email', (e.currentTarget as HTMLInputElement).value)
            }
          />
          {errors['client.email'] && (
            <span class="field-error">{errors['client.email']}</span>
          )}
        </div>

        <div class="field">
          <label for="client-taxid">Client GSTIN / Tax ID</label>
          <input
            id="client-taxid"
            type="text"
            value={client.taxId}
            placeholder="Optional"
            onInput={(e) =>
              updateField('taxId', (e.currentTarget as HTMLInputElement).value)
            }
          />
        </div>
      </div>
    </section>
  );
}
