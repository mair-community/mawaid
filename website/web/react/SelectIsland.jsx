import Select from 'react-select';

/**
 * A react-select control wearing the MAWAID stylesheet.
 *
 * `unstyled` strips react-select's own emotion styles so the appearance comes
 * entirely from `web/css/styles.css` (the `.rs__*` block). Single-value controls
 * take and return a string; `isMulti` controls take and return a string array.
 * Options may carry a `count`, shown beside the label in the menu.
 */
export default function SelectIsland({
  options,
  value,
  onChange,
  ariaLabel,
  isMulti = false,
  isSearchable = false,
  placeholder = 'Select…',
}) {
  const selected = isMulti
    ? options.filter((option) => (value || []).includes(option.value))
    : options.find((option) => option.value === value) ?? null;

  return (
    <Select
      unstyled
      className={isMulti ? `rs rs--multi${selected.length ? ' rs--active' : ''}` : 'rs'}
      classNamePrefix="rs"
      options={options}
      value={selected}
      isMulti={isMulti}
      closeMenuOnSelect={!isMulti}
      hideSelectedOptions={false}
      controlShouldRenderValue={!isMulti}
      onChange={(next) => onChange(isMulti ? (next || []).map((o) => o.value) : next ? next.value : null)}
      aria-label={ariaLabel}
      isSearchable={isSearchable}
      isClearable={false}
      placeholder={isMulti && selected.length ? `${placeholder} · ${selected.length}` : placeholder}
      menuPlacement="auto"
      isOptionDisabled={(option) => option.count === 0 && !(value || []).includes?.(option.value)}
      formatOptionLabel={(option, { context }) => (context === 'menu'
        ? (
          <span className="rs__opt">
            {isMulti && <span className="rs__tick" aria-hidden="true" />}
            <span className="rs__label">{option.label}</span>
            {option.count != null && <span className="rs__count">{option.count}</span>}
          </span>
        )
        : option.label)}
      noOptionsMessage={() => 'No matches'}
    />
  );
}
