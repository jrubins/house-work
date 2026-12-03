import { useSuspenseQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { EmptyState, PageHeader, Panel } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { DocumentForm } from '@/features/documents/document-form';
import { DocumentList } from '@/features/documents/document-list';
import {
  documentsQueryOptions,
  useAddDocuments,
  useDeleteDocument,
} from '@/features/documents/queries';
import { canEdit, useCurrentHome } from '@/features/homes/current-home';
import { todayIso } from '@/lib/format';

export function DocumentsPage() {
  const home = useCurrentHome();
  const { data: documents } = useSuspenseQuery(documentsQueryOptions(home.id));
  const addDocuments = useAddDocuments(home.id);
  const deleteDocument = useDeleteDocument(home.id);
  const [adding, setAdding] = useState(false);
  const editable = canEdit(home.role);

  return (
    <>
      <PageHeader
        title="Documents"
        description="Paperwork about the home: insurance, the deed, permits, inspections, leases. To do reminds you before anything with an expiry date lapses."
        actions={
          editable && !adding ? <Button onClick={() => setAdding(true)}>Add document</Button> : null
        }
      />
      {adding ? (
        <Panel title="Add a document">
          <DocumentForm
            onSubmit={async (document) => {
              await addDocuments.mutateAsync({ documents: [document] });
              setAdding(false);
            }}
            onCancel={() => setAdding(false)}
          />
        </Panel>
      ) : null}
      {documents.length === 0 ? (
        adding ? null : (
          <EmptyState>
            No documents yet. Add links to proof of insurance, the deed, permits or a lease.
          </EmptyState>
        )
      ) : (
        <Panel title={`All documents (${documents.length})`}>
          <DocumentList
            documents={documents}
            today={todayIso()}
            onDelete={
              editable
                ? (document) => {
                    if (window.confirm(`Remove “${document.name}”?`))
                      deleteDocument.mutate(document.id);
                  }
                : undefined
            }
          />
        </Panel>
      )}
    </>
  );
}
