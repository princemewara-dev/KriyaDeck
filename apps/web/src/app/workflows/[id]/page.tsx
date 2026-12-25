import { WorkflowEditClient } from './workflow-edit-client';

export function generateStaticParams() {
  return [{ id: 'local' }];
}

export default function WorkflowEditPage() {
  return <WorkflowEditClient />;
}
