/** Replaces a dialog's buttons when a name looks like medication. Nothing is saved until "Save anyway". */
export function MedicineNote({ onBack, onSave, onClose }: { onBack: () => void; onSave: () => void; onClose: () => void }) {
  return (
    <>
      <div className="warn" role="alert">
        <h3>Is this for medicines?</h3>
        <p>This app isn&apos;t a safe way to keep track of medicines. A missed or repeated tap could lead someone to miss a dose, or take it twice.</p>
        <p>Ask a pharmacist about the best way to keep track, or use an app made for medicines.</p>
      </div>
      <div className="acts">
        <button type="button" className="main" autoFocus onClick={onBack}>Go back</button>
        <button type="button" onClick={onSave}>Save anyway</button>
        <button type="button" onClick={onClose}>Cancel</button>
      </div>
    </>
  );
}
