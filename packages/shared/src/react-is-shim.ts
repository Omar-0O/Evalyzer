const REACT_FRAGMENT_TYPE = Symbol.for('react.fragment');
const REACT_ELEMENT_TYPE = Symbol.for('react.transitional.element');
const REACT_LEGACY_ELEMENT_TYPE = Symbol.for('react.element');

export function isFragment(object: any): boolean {
  return (
    typeof object === 'object' &&
    object !== null &&
    (object.$$typeof === REACT_ELEMENT_TYPE || object.$$typeof === REACT_LEGACY_ELEMENT_TYPE) &&
    object.type === REACT_FRAGMENT_TYPE
  );
}

export function isElement(object: any): boolean {
  return (
    typeof object === 'object' &&
    object !== null &&
    (object.$$typeof === REACT_ELEMENT_TYPE || object.$$typeof === REACT_LEGACY_ELEMENT_TYPE)
  );
}

export default { isFragment, isElement };
