// Assa o lacre fora da thread principal: a conta por pixel travava a página por até 200 ms no celular.
import { sealPixels } from './seal'

const ctx = self as unknown as { onmessage: (e: MessageEvent<{ id: number; N: number; mask: Float32Array }>) => void; postMessage: (m: unknown, t: Transferable[]) => void }

ctx.onmessage = ({ data: { id, N, mask } }) => {
  const data = sealPixels(N, mask)
  ctx.postMessage({ id, data }, [data.buffer])
}
