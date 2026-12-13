Feature: Seeing the Financial Plans
  A Financial Plan is the organization's plan for one year. It holds one Operations Plan and a Program Plan for any
  of the organization's program areas, and the P&L they make together. Planners work on it as a whole, through their
  AI: it starts as a draft, and when it's ready a Plan Admin freezes it. A draft's numbers are calculated again after every
  change to it, wherever the change is made. A frozen Financial Plan's plans and numbers never change, though its name,
  note, and the date it's active from can. A Plan Admin makes a Financial Plan active from a date, a draft or
  a frozen one. The plan active on a day is the one for its year with the latest date on or before it. To change the plan after that, a planner duplicates it, and the copy begins as a draft. A plan no one
  needs any more can be archived, which takes it off Planning's list until someone turns on archived plans. A year can have several drafts at once, so planners can weigh options, such as
  two drafts started from the same Financial Plan, one with two coaches and one with three. Each Financial Plan has a
  name, and a short note that says what it was for, such as "Reviewed with the board", which can link to the
  spreadsheet it came from.

  A plan's activities are grouped into activity blocks, one date each, and each activity block is given its staff,
  powerboats and sailboats. Each program has its settings: the staff level that leads it, and how many sailors one of
  them can take. Short notes, in the planner's own words, say what the settings can't, for the planner's AI to follow:
  a program area's list of notes, and a note on each program.
  The engine costs what the activity blocks are given, and warns where they break a limit, such as a practice on a day
  CSC is closed.

  Planning is where planners, and anyone else who can read plans, see the Financial Plans as a set of reports: an
  Overview, for the board, of whether the year ends with more cash or less, where the money comes from and goes, and
  what each program takes in and costs; a Calendar; the Assumptions; one for each program area; Non-program, with other
  revenue and management and general; and Fundraising and capital, with contributions and grants and capital purchases. A program area's report includes its coaches' wages, its powerboats, and its indirect
  costs, such as the office: its offerings' share of every program's MTDC, times the year's indirect costs. A Plan Writer can rename any Financial Plan, change its note,
  duplicate one, and delete a draft here. A Plan Admin can also freeze a draft, make one active from a date,
  and archive one, from its report or right in Planning's list. In a draft, a Plan Writer also changes a program area's
  assumptions on its report: its notes save as they're written, and its programs' settings and note,
  fixed costs, staff time, and its offerings' fee, target, capacity and note wait for Save, which calculates the
  numbers again. Anyone who can change a draft saves a checkpoint of it, a copy with a note that never changes, which only
  the draft lists, to duplicate if the draft goes wrong. On a draft's Assumptions, under Staff, Revenue, Resources, Other costs and Calendar, a Plan Admin changes the
  Operations Plan's numbers, staff levels and dates the same way. Everything else about a plan is changed through their AI. Every plan and number here is made up for the run.

  Rule: Planning lists every Financial Plan in one table, under its year, newest first

    Scenario: A frozen Financial Plan and a draft started from it
      Given I'm a planner who can read plans
      And a frozen Financial Plan for 2027 named "Budget", noted "Reviewed with the board"
      And a draft started from it named "Two coaches"
      And I've signed in
      When I open Planning
      Then I see "Budget", marked frozen, and "Two coaches", marked as a draft
      And "Budget" shows its note and the day it was frozen
      And "Two coaches" shows it was started from "Budget"

    Scenario: Each Financial Plan shows its revenue, expenses, and net change in cash, donations included
      Given I'm a planner who can read plans
      And a frozen Financial Plan for 2027 whose camp takes in $10,000 and spends $5,000 running it, with $2,000 of donations
      And I've signed in
      When I open Planning
      Then "Budget" shows revenue of $12,000, expenses of $5,000, and a net change in cash of $7,000

    Scenario: A note links to the spreadsheet a plan came from
      Given I'm a planner who can read plans
      And a frozen Financial Plan for 2027 named "Budget", noted "From the [budget spreadsheet](https://example.com/budget)"
      And I've signed in
      When I open Planning
      Then "Budget"'s note links "budget spreadsheet" to https://example.com/budget

    Scenario: Leaving out the drafts
      Given I'm a planner who can read plans
      And a frozen Financial Plan for 2027 named "Budget", noted "Reviewed with the board"
      And a draft started from it named "Two coaches"
      And I've signed in
      When I open Planning
      And I turn off drafts
      Then Planning lists "Budget"
      And Planning no longer lists "Two coaches"

  Rule: A Financial Plan's Overview shows each program from revenue to net, its revenue and expenses as Form 990 groups them, and its Statement of activity

    Scenario: A Financial Plan with an Operations Plan and two Program Plans
      Given I'm a planner who can read plans
      And a frozen Financial Plan with an Operations Plan, and Program Plans for Youth Racing and Adult Sailing
      And I've signed in
      When I open that Financial Plan
      Then its Statement of activity shows $10,000 of operating revenue and net operating income of $5,000
      And Programs has a row for Youth Racing, its camp, Adult Sailing, and all programs
      And the camp's row shows revenue of $10,000 and net of $5,000
      And per participant, the camp takes in $1,000 and nets $500
      And its revenue by source shows $10,000 of program service revenue, all of it Youth Racing's
      And I can switch to Calendar, Assumptions, Youth Racing, Adult Sailing, Non-program, and Fundraising and capital

  Rule: A program area's report shows its revenue and expenses, with its wages and its indirect costs

    Scenario: A Program Plan in a frozen Financial Plan
      Given I'm a planner who can read plans
      And a frozen Financial Plan whose Youth Racing offering took in $10,000, paid $3,000 of coaches' wages, and has the office's $1,500 to itself
      And I've signed in
      When I open Youth Racing's report in that Financial Plan
      Then it shows $10,000 of revenue, $3,000 of coaches' wages, and $1,500 of the office
      And opening the coaches' wages shows how they were calculated

    Scenario: A Program Plan in a draft
      Given I'm a planner who can read plans
      And a draft Financial Plan whose Operations Plan pays coaches $30 an hour and has $1,000 of office costs
      And its only Program Plan has an offering with a coach on every practice, 100 hours in all
      And I've signed in
      When I open Youth Racing's report in the draft
      Then it shows $3,000 of coaches' wages
      And it shows $1,000 of the office

  Rule: A program area's offerings show revenue, expenses and net for each term, and each program within it

    Scenario: A term that loses money
      Given I'm a planner who can read plans
      And a frozen Financial Plan whose Youth Racing makes $20,000 in "Summer 2027" and loses $5,000 in "Fall 2027"
      And I've signed in
      When I open Youth Racing's report in that Financial Plan
      Then "Summer 2027" shows a net of $20,000, and "Fall 2027" a net of −$5,000
      And its program shows a net of $20,000 in "Summer 2027"

  Rule: A frozen Financial Plan shows the P&L it was frozen with, and never recalculates it

    Scenario: A Financial Plan started from it doesn't change its numbers
      Given I'm a planner who can read plans
      And a frozen Financial Plan named "Budget" whose Youth Racing offering spent $5,000, with $1,000 of office costs
      And a Financial Plan started from "Budget" whose office costs $2,000
      And I've signed in
      When I open Youth Racing's report in "Budget"
      Then it shows $1,000 of the office

  Rule: A draft's P&L is calculated again after every change to it, wherever the change is made

    Scenario: A draft's numbers follow a change made through a planner's AI
      Given I'm a planner who can read plans
      And a draft Financial Plan whose Youth Racing plan has one offering of 10 sailors at $1,000 each
      And I've signed in
      When I open Youth Racing's report in the draft
      And a planner's AI raises the offering's price to $1,200
      Then it shows $12,000 of revenue, without my reloading the page
      And its offering's fee shows $1,200

  Rule: A program area's assumptions show its programs' settings and notes, and each offering's fee and target

    Scenario: An offering's target and fee, and its program's settings
      Given I'm a planner who can read plans
      And a draft Financial Plan whose Youth Racing plan has one offering of 10 sailors at $1,000 each
      And its program is led by a Lead coach, at 5 sailors per coach, with the note "Sail in pairs"
      And I've signed in
      When I open Youth Racing's report in the draft
      Then its offering shows a fee of $1,000 and a target of 10 participants
      And its assumptions show the program's Lead coach, 5 sailors per coach, and the note "Sail in pairs"

  Rule: The Overview shows the Financial Plan's note and the notes every program follows, and Assumptions the rates every plan uses

    Scenario: The notes, and a coach's pay
      Given I'm a planner who can read plans
      And a draft Financial Plan whose Operations Plan pays coaches $30 an hour and has $1,000 of office costs
      And the Financial Plan's note "Two coaches on summer mornings"
      And the Operations Plan's note "No more than 4 powerboats on the water"
      And I've signed in
      When I open the draft
      And I open its notes
      Then I see the Financial Plan's note "Two coaches on summer mornings"
      And I see the note "No more than 4 powerboats on the water"
      When I open the draft's Assumptions
      Then I see the coach's pay of $30.00 an hour

  Rule: A Plan Admin changes a draft's Operations Plan on Assumptions

    Scenario: A change to a coach's pay waits for Save
      Given I'm a Plan Admin
      And a draft Financial Plan whose Operations Plan pays coaches $30 an hour and has $1,000 of office costs
      And I've signed in
      When I open the draft's Assumptions
      And I change the coach's pay to $32 an hour
      Then the coach's pay is marked changed, with 1 unsaved change
      When I save the changes
      Then the change is saved
      When I reload the page
      Then the coach's pay is $32 an hour

    Scenario: A Plan Writer who isn't a Plan Admin can't change them
      Given I'm a Plan Writer
      And a draft Financial Plan whose Operations Plan pays coaches $30 an hour and has $1,000 of office costs
      And I've signed in
      When I open the draft's Assumptions
      Then I see the coach's pay of $30.00 an hour
      And I see no way to change the Assumptions

  Rule: A Plan Writer changes a draft program area's assumptions on its report

    Scenario: The area's notes save as they're written, and a program's note waits for Save
      Given I'm a Plan Writer
      And a draft Financial Plan whose Youth Racing plan has one offering of 10 sailors at $1,000 each
      And its program is led by a Lead coach, at 5 sailors per coach, with the note "Sail in pairs"
      And I've signed in
      When I open Youth Racing's report in the draft
      And I open its assumptions
      And I add the note "No sailing in lightning" to Youth Racing
      And I change the program's note to "Sail in threes"
      And I save the changes
      And I reload the page
      Then Youth Racing's notes show "No sailing in lightning"
      And the program's note shows "Sail in threes"
      When I clear the program's note
      And I save the changes
      And I reload the page
      Then the program has no note

    Scenario: A change to a fee waits for Save, then the numbers are calculated again
      Given I'm a Plan Writer
      And a draft Financial Plan whose Youth Racing plan has one offering of 10 sailors at $1,000 each
      And I've signed in
      When I open Youth Racing's report in the draft
      And I change the offering's fee to $1,200
      Then its fee is marked changed, with 1 unsaved change
      And it shows $10,000 of revenue
      When I save the changes
      Then nothing is marked changed
      And it shows $12,000 of revenue, without my reloading the page

    Scenario: Discarding a change
      Given I'm a Plan Writer
      And a draft Financial Plan whose Youth Racing plan has one offering of 10 sailors at $1,000 each
      And its program is led by a Lead coach, at 5 sailors per coach, with the note "Sail in pairs"
      And I've signed in
      When I open Youth Racing's report in the draft
      And I open its assumptions
      And I change the program's sailors per coach to 4
      And I discard the changes
      Then its assumptions show 5 sailors per coach

    Scenario: A frozen Financial Plan's assumptions can't be changed
      Given I'm a Plan Writer
      And a frozen Financial Plan whose Youth Racing offering took in $10,000, paid $3,000 of coaches' wages, and has the office's $1,500 to itself
      And I've signed in
      When I open Youth Racing's report in that Financial Plan
      And I open its assumptions
      Then I see no way to change its notes or settings

    Scenario: A planner who can only read plans can't change a draft's assumptions
      Given I'm a planner who can read plans
      And a draft Financial Plan whose Youth Racing plan has one offering of 10 sailors at $1,000 each
      And I've signed in
      When I open Youth Racing's report in the draft
      And I open its assumptions
      Then I see no way to change its notes or settings

  Rule: A program area's calendar shows its offerings over the year, then a day's activities at their times, with their staff and boats

    Scenario: A day's practice with no coach yet
      Given I'm a planner who can read plans
      And a draft Financial Plan whose Youth Racing plan has one offering of 10 sailors at $1,000 each
      And it practices each weekday morning for two weeks with a Lead coach, but the last day has no coach yet
      And I've signed in
      When I open Youth Racing's report in the draft
      Then the calendar shows the offering's 10 sailors across both weeks
      When I choose Fri, Jul 16 on the calendar
      Then the page stays where it was
      And that day's practice shows no staff or boats

  Rule: The planning engine's warnings are listed on each program area's report and marked where they apply

    Scenario: A practice on a closed day is pointed out
      Given I'm a planner who can read plans
      And a draft with a practice on a closed day
      And I've signed in
      When I open Youth Racing's report in the draft
      Then a warning says the practice falls on a closed day, on that day
      When I open that day from the warning
      Then the calendar shows the day, with the warning on the practice

    Scenario: The same problem on several days is one warning
      Given I'm a planner who can read plans
      And a draft with practices on two closed days
      And I've signed in
      When I open Youth Racing's report in the draft
      Then one warning says practices fall on a closed day, on 2 days
      When I open that warning
      Then it lists each day, with what's closed that day

  Rule: A Plan Writer can rename a Financial Plan, note it, duplicate it, and delete a draft

    Scenario: Renaming a draft and noting it
      Given I'm a Plan Writer
      And a draft Financial Plan named "Two coaches"
      And I've signed in
      When I open "Two coaches"
      And I rename it "Two coaches, more boats" and note it "For the board"
      Then the page is titled "Two coaches, more boats"
      And Planning shows "Two coaches, more boats" with the note "For the board"

    Scenario: Duplicating a frozen Financial Plan
      Given I'm a Plan Writer
      And a frozen Financial Plan for 2027 named "Budget"
      And I've signed in
      When I open "Budget" and duplicate it as "Budget, three coaches"
      Then I'm on the draft "Budget, three coaches"
      And it holds the same plans as "Budget"

    Scenario: A planner who can only read plans can't change them
      Given I'm a planner who can read plans
      And a frozen Financial Plan for 2027 named "Budget"
      And I've signed in
      When I open "Budget"
      Then I see no way to edit it or duplicate it
      And Planning has no actions for "Budget"

    Scenario: Deleting a draft from Planning
      Given I'm a Plan Writer
      And a draft Financial Plan named "Two coaches"
      And I've signed in
      When I open Planning
      And I delete "Two coaches"
      Then Planning no longer lists "Two coaches"

    Scenario: A Plan Writer can't freeze a Financial Plan, make it active, or archive it
      Given I'm a Plan Writer
      And a draft Financial Plan named "Two coaches"
      And I've signed in
      When I open "Two coaches"
      Then I see no way to freeze it or make it active
      And Planning has no way to freeze "Two coaches" or make it active

  Rule: A planner saves a checkpoint of a draft, with a note, and duplicates it if the draft goes wrong

    Scenario: Saving a checkpoint and starting again from it
      Given I'm a Plan Writer
      And a draft Financial Plan named "Two coaches"
      And I've signed in
      When I open "Two coaches"
      And I save a checkpoint noted "Before more boats"
      Then the draft lists a checkpoint from today noted "Before more boats"
      And Planning doesn't list the checkpoint
      When I open that checkpoint
      Then it's marked a checkpoint, with no way to change it
      When I duplicate it
      Then I'm on the draft "Two coaches from today's checkpoint"

    Scenario: A draft with checkpoints can't be deleted
      Given I'm a Plan Writer
      And a draft Financial Plan named "Two coaches"
      And I've signed in
      When I open "Two coaches"
      And I save a checkpoint noted "Before more boats"
      And I open Planning
      And I try to delete "Two coaches"
      Then I'm told it can't be deleted, since it has checkpoints

    Scenario: The new draft takes the active date of the draft it replaces
      Given I'm a Plan Admin
      And a draft Financial Plan named "Two coaches"
      And I've signed in
      When I open "Two coaches"
      And I make it active from July 1, 2026
      And I save a checkpoint noted "Before more boats"
      And I open that checkpoint
      And I duplicate it, active in place of "Two coaches"
      Then I'm on the draft "Two coaches from today's checkpoint"
      And it's active since "Jul 1, 2026"

  Rule: A Plan Admin can freeze a Financial Plan, make it active from a date, and archive it

    Scenario: Freezing a draft
      Given I'm a Plan Admin
      And a draft Financial Plan named "Two coaches"
      And I've signed in
      When I open "Two coaches"
      And I freeze it
      Then it's marked frozen

    Scenario: Freezing a draft from Planning
      Given I'm a Plan Admin
      And a draft Financial Plan named "Two coaches"
      And I've signed in
      When I open Planning
      And I freeze "Two coaches" there
      Then Planning marks "Two coaches" frozen, for good

    Scenario: Archiving a frozen Financial Plan
      Given I'm a Plan Admin
      And a frozen Financial Plan for 2027 named "Budget"
      And I've signed in
      When I open Planning
      And I archive "Budget"
      Then Planning no longer lists "Budget"
      And Planning lists "Budget" when I turn on archived plans

    Scenario: Making a frozen Financial Plan active from a date
      Given I'm a Plan Admin
      And a frozen Financial Plan for 2027 named "Budget"
      And I've signed in
      When I open "Budget"
      And I make it active from July 1, 2026
      Then it's active since "Jul 1, 2026"

    Scenario: Making a Financial Plan active from Planning
      Given I'm a Plan Admin
      And a frozen Financial Plan for 2027 named "Budget"
      And I've signed in
      When I open Planning
      And I make "Budget" active from July 1, 2026 there
      Then Planning shows "Budget" active from "Jul 1, 2026"

  Rule: Only someone who can read plans can see them

    Scenario: A coach who can't read plans doesn't see them
      Given I'm a coach who can't read plans
      And I've signed in
      When I open Planning
      Then the page says I don't have access to plans
      And no plan, version, or amount appears
