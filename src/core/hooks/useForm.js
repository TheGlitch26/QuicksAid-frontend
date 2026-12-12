import { useCallback, useState } from 'react';
import { isValid, validate } from '../utils/validation';

// Form state + yoxlama. Xətalar ilk göndərmədən sonra görünür və sahə dəyişdikcə yenilənir.
export function useForm(initial, schema) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);

  const setField = useCallback(
    (field, input) =>
      setValues((current) => {
        const next = { ...current, [field]: input };
        if (submitted) setErrors(validate(next, schema));
        return next;
      }),
    [schema, submitted],
  );

  // Göndərməzdən əvvəl çağırılır: düzgündürsə true.
  const check = useCallback(() => {
    const found = validate(values, schema);
    setErrors(found);
    setSubmitted(true);
    return isValid(found);
  }, [values, schema]);

  const reset = useCallback((next = initial) => {
    setValues(next);
    setErrors({});
    setSubmitted(false);
  }, [initial]);

  // Input-a bağlamaq üçün: <input {...bind('name')} />
  const bind = (field) => ({ value: values[field] ?? '', onChange: (event) => setField(field, event.target.value), 'aria-invalid': errors[field] ? true : undefined });

  return { values, errors, setField, setValues, check, reset, bind };
}
