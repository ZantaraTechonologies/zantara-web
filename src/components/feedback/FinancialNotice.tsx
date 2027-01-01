import { useFinancialRestriction } from '../../store/financialPolicy';
import { restrictionMessage } from '../../utils/requestErrors';

export function FinancialNotice() {
    const restricted = useFinancialRestriction();
    return restricted ? <p role="status" className="sticky top-0 z-30 bg-warning text-warning font-semibold text-sm px-5 py-3 mb-4 rounded-xl">{restrictionMessage}</p> : null;
}
