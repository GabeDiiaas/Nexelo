export type Operator = {name:string;access:string;userCode?:string}

export function OperatorIdentity({operator,label}:{operator:Operator;label:string}) {
  const initials=operator.name.trim().split(/\s+/).slice(0,2).map(word=>word[0]).join('').toUpperCase()
  return <div className="operator-identity">
    <span className="operator-avatar" aria-hidden="true">{initials}</span>
    <div>
      <span className="operator-role-label">{label}</span>
      <strong>{operator.name}</strong>
      <small className="operator-details">
        {operator.access&&<span>{operator.access}</span>}
        {operator.userCode&&<span className="operator-code">Código {operator.userCode}</span>}
      </small>
    </div>
  </div>
}
