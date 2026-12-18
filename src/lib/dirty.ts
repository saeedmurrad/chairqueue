// Settings forms that change nothing until "Save". While a form has changes that are not saved,
// its save bar says "Unsaved changes" with Cancel and Save; leaving the page then asks first.
// Cancel puts back what was last saved. The page decides what "saving" means.
type Values = Record<string, string>;
const open = new Set<() => boolean>();
window.addEventListener('beforeunload', (e) => {
  if ([...open].some((dirty) => dirty())) { e.preventDefault(); e.returnValue = ''; }
});

export function trackForm(form: HTMLFormElement, o: { bar: HTMLElement; save: (f: FormData) => Promise<string>; clean?: string; unsaved?: string }) {
  let saved: Values | null = null; // nothing loaded yet: nothing to lose
  let saving = false;
  const msg = o.bar.querySelector<HTMLElement>('.u-savebar__msg')!;
  const buttons = [...o.bar.querySelectorAll<HTMLButtonElement>('button')];
  const fields = () => [...form.elements].filter((el): el is HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement => 'name' in el && Boolean((el as HTMLInputElement).name) && (el as HTMLInputElement).type !== 'submit');
  const now = (): Values => Object.fromEntries(fields().map((el) => [el.name, el instanceof HTMLInputElement && el.type === 'checkbox' ? String(el.checked) : el.value]));
  const dirty = () => saved !== null && fields().some((el) => (el instanceof HTMLInputElement && el.type === 'checkbox' ? String(el.checked) : el.value) !== (saved![el.name] ?? ''));
  const paint = (text?: string) => {
    const d = dirty();
    o.bar.classList.toggle('is-clean', !d);
    msg.textContent = text ?? (d ? (o.unsaved ?? 'Unsaved changes') : (o.clean ?? 'All changes saved'));
    buttons.forEach((b) => { b.disabled = saving || !d; });
  };
  const put = (v: Values) => fields().forEach((el) => {
    if (!(el.name in v)) return;
    if (el instanceof HTMLInputElement && el.type === 'checkbox') el.checked = v[el.name] === 'true';
    else el.value = v[el.name];
  });
  form.addEventListener('input', () => paint());
  form.addEventListener('change', () => paint());
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (saving || !dirty()) return;
    saving = true;
    paint('Saving…');
    let err = '';
    try { err = await o.save(new FormData(form)); } catch { err = 'Could not save. Check the internet connection and try again.'; }
    saving = false;
    if (!err) saved = now();
    paint(err || 'Saved');
  });
  buttons.filter((b) => b.type !== 'submit').forEach((b) => b.addEventListener('click', () => { if (saved) put(saved); paint(); }));
  open.add(dirty);
  return {
    dirty,
    // The values as saved (from the database). Ignored while someone has unsaved changes.
    load(v: Values) { if (dirty()) return; saved = { ...now(), ...v }; put(saved); paint(); },
    reset() { if (saved) put(saved); paint(); },
  };
}
