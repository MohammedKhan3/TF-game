// Reactions that belong to no chapter (STORY_BIBLE.md section 5, "System reactions"). {rotate: [...]} never repeats back to back.
// A line with an `if` waits until it can be true: what Nib admits in chapter 6 is not let slip in chapter 1.
const nib = (text, mood) => ({ who: 'nib', text, mood })
const told = (...ids) => c => ids.some(id => c.game.profile.told?.includes(id))
const rotate = (...lines) => ({ rotate: lines })
export const SYSTEM = {
  'sys.nib.plan_create': rotate(nib("Look at that. It isn't there so beautifully.", 'wonder'), nib('Ghost first, bridge second. I like to be warned.', 'happy')),
  'sys.nib.plan_change': rotate(nib('Same thing, different shape. We should all be so lucky.', 'calm')),
  'sys.nib.plan_destroy': rotate(nib("Red. I don't love red. Are we standing on any of it?", 'worried'), nib("Something's leaving. Make sure it's something you meant.", 'worried')),
  'sys.nib.plan_replace': rotate(nib("Gone, then back. It won't be the same one, you know.", 'worried'), nib("Whatever it picked up along the way won't come with it.", 'sad')),
  'sys.nib.plan_none': rotate(nib('Nothing to do. The page and the world agree. Savour it.', 'happy')),
  'sys.nib.plan_nib': rotate(nib("Five plans and I'm not in any of them. Not even a squiggle.", 'sad')),
  'sys.nib.apply_ok': rotate(nib("Oh, that's solid. That's properly solid.", 'happy'), nib('I felt that in my handle.', 'happy'), nib("You wrote that. You wrote that and now it's *there*.", 'wonder')),
  'sys.nib.apply_gone': rotate(nib("And that's gone. The page didn't even raise its voice.", 'worried')),
  'sys.nib.apply_partial': rotate(nib("Some of it stuck. It'll remember which. So should we.", 'worried')),
  // apply_said_no: a plain "no". apply_y: some other word. apply_no: nothing at all.
  'sys.nib.apply_said_no': rotate(nib('No is a perfectly good answer.', 'calm'), { ...nib('No is a perfectly good answer. Took someone I know years.', 'calm'), if: told('ch5.ottoline.no', 'ch5.ottoline.closes') }),
  'sys.nib.apply_y': rotate(nib("It wants the whole word. All three letters. It's formal like that.", 'calm')),
  'sys.nib.apply_no': rotate(nib("Nothing's changed. It moves for a whole *yes*, and for nothing less.", 'calm')),
  // fail_line: the error names a line. error_noline: it does not.
  'sys.nib.fail_line': rotate(nib("It's not cross. It's telling you which line.", 'calm'), nib("Something in there doesn't mean what you meant.", 'worried'), { ...nib('Idony used to swear at this bit. Creatively.', 'happy'), if: told('ch6.companion.confess') }),
  'sys.nib.error_noline': rotate(nib("It's not cross. It's telling you what it went looking for.", 'calm')),
  'sys.nib.validate_ok': rotate(nib("It reads. Whether it's wise is another matter.", 'calm')),
  'sys.nib.locked': rotate(nib("Someone's got the pen. We wait, or we go and find them.", 'worried')),
  'sys.nib.fall': rotate(nib("We'll call that a survey.", 'happy'), nib("The bottom's still there, then. Good to know.", 'calm')),
  'sys.nib.idle': rotate(nib("Take your time. I've had practice.", 'calm')),
  'sys.nib.offer_air': nib('That one again. I could ask the air to be kinder about it.', 'calm'),
  'sys.nib.read_out': nib('Shall I read you the page on this? Out loud, slowly, no charge.', 'calm'),
}
