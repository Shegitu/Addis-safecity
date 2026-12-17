import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getPage, formatDate } from '../../services/api';
import { useFetch } from '../../hooks/useFetch';
import { PageHeader, Spinner, ErrorState, Pagination } from '../../components/ui';

export default function Audit() {
  const { t, i18n } = useTranslation();
  const [page, setPage] = useState(1);
  const { data, loading, error, reload } = useFetch(() => getPage('/admin/audit', { page }), [page]);
  return (
    <div>
      <PageHeader title={t('nav.audit')} />
      {loading && !data ? <Spinner /> : error ? <ErrorState message={error} onRetry={reload} /> : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[42rem] text-sm">
            <thead><tr className="border-b border-line">{['admin.auditWhen', 'admin.auditWho', 'admin.auditAction', 'admin.auditEntity'].map((k) => <th key={k} scope="col" className="p-3 text-start">{t(k)}</th>)}</tr></thead>
            <tbody>{data.data.map((l) => (
              <tr key={l.id} className="border-b border-line align-top last:border-0">
                <td className="whitespace-nowrap p-3">{formatDate(l.createdAt, i18n.language)}</td>
                <td className="p-3">{l.user ? `${l.user.name} (${t(`roles.${l.user.role}`)})` : '–'}</td>
                <td className="p-3 font-mono">{l.action}</td>
                <td className="p-3">{l.entity}{l.entityId && <span className="block font-mono text-xs text-muted">{l.entityId.slice(0, 8)}</span>}</td>
              </tr>))}</tbody>
          </table>
          <Pagination meta={data.meta} onPage={setPage} />
        </div>
      )}
    </div>
  );
}
