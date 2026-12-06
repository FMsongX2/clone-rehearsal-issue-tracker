import { useSearchParams } from 'react-router';
import { useStoreApis } from '../store/context';
import { Kbd } from './glyphs';

export function EmptyState({ filtered }: { filtered: boolean }) {
  const { ui } = useStoreApis();
  const [params, setParams] = useSearchParams();

  if (filtered) {
    return (
      <div className="empty" role="status">
        <h2>No issues match these filters</h2>
        <p>Try a different search, or clear the filters to see every issue.</p>
        <button
          type="button"
          className="secondary-button"
          onClick={() => {
            const issue = params.get('issue');
            setParams(issue ? { issue } : {}, { replace: true });
          }}
        >
          Clear filters
        </button>
      </div>
    );
  }
  return (
    <div className="empty" role="status">
      <h2>No issues yet</h2>
      <p>
        Press <Kbd>C</Kbd> to create the first one.
      </p>
      <button type="button" className="primary-button" onClick={() => ui.getState().setCreateOpen(true)}>
        Create issue
      </button>
    </div>
  );
}
