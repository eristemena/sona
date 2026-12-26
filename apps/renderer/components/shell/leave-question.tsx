import { useLeaveQuestion } from '../../lib/address'
import { Question } from '../ui/question'

/** After Back or Forward in the browser. The buttons on the page have their own question. */
export function LeaveQuestion() {
  const { isAsking, leave, stay } = useLeaveQuestion()

  return (
    <Question
      noLabel="Keep editing"
      onNo={stay}
      onYes={leave}
      open={isAsking}
      title="Leave without saving?"
      yesLabel="Leave"
    >
      Your new text will be lost.
    </Question>
  )
}
