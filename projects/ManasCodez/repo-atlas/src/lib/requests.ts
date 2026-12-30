import type { Node, CallExpression } from '@babel/types'

// Be conservative about globals or imported clients shadowed by local declarations.
export function requests() {
  const clients = new Set<string>()
  const shadowed = new Set<string>()
  const calls: CallExpression[] = []
  function binding(n: Node | null | undefined) {
    if (!n) return
    switch (n.type) {
      case 'Identifier':
        shadowed.add(n.name)
        break
      case 'AssignmentPattern':
        binding(n.left)
        break
      case 'RestElement':
        binding(n.argument)
        break
      case 'ArrayPattern':
        n.elements.forEach(binding)
        break
      case 'ObjectPattern':
        n.properties.forEach((p) => binding(p.type === 'ObjectProperty' ? p.value : p.argument))
        break
    }
  }
  function track(n: Node) {
    switch (n.type) {
      case 'ImportDeclaration':
        for (const s of n.specifiers) {
          if (n.source.value === 'axios' && s.type === 'ImportDefaultSpecifier')
            clients.add(s.local.name)
          else binding(s.local)
        }
        break
      case 'FunctionDeclaration':
      case 'FunctionExpression':
        binding(n.id)
        n.params.forEach(binding)
        break
      case 'ArrowFunctionExpression':
      case 'ObjectMethod':
      case 'ClassMethod':
        n.params.forEach(binding)
        break
      case 'VariableDeclarator':
        binding(n.id)
        break
      case 'CatchClause':
        binding(n.param)
        break
      case 'CallExpression':
        calls.push(n)
        break
    }
  }
  function resolve(call: CallExpression) {
    const { callee, arguments: args } = call
    let client = '',
      method = ''
    if (callee.type === 'Identifier') client = callee.name
    if (
      callee.type === 'MemberExpression' &&
      !callee.computed &&
      callee.object.type === 'Identifier' &&
      callee.property.type === 'Identifier'
    ) {
      client = callee.object.name
      method = callee.property.name
    }
    if (shadowed.has(client)) return
    const fetch =
      (client === 'fetch' && !method) ||
      (['window', 'globalThis'].includes(client) && method === 'fetch')
    if (!fetch && !(clients.has(client) && /^(get|post|put|patch|delete|head|options)?$/.test(method)))
      return
    const arg = args[0]
    const spec =
      arg?.type === 'StringLiteral'
        ? arg.value
        : arg?.type === 'TemplateLiteral' && !arg.expressions.length
          ? arg.quasis[0].value.cooked
          : null
    if (!spec || !spec.startsWith('/') || spec.startsWith('//')) return
    return { spec, evidence: client + (method ? '.' + method : '') + '(' + JSON.stringify(spec) + ')' }
  }
  return { track, calls, resolve }
}
