using static Kanbular.Api.Services.OfficialTemplates;

namespace Kanbular.Api.Services;

// Os templates do Kanbular em inglês. Mesmas chaves, colunas e tarefas do português
// (OfficialTemplates.cs): mudou lá, mude aqui e no espanhol. O que só existe no Brasil
// (ENEM, Serasa, ABNT) vira o equivalente que serve em qualquer país.
public static class OfficialTemplatesEn
{
    public static readonly IReadOnlyList<OfficialTemplate> All =
    [
        new("start-here", new(
            "Get to know Kanbular",
            "Learn the board by using it: move, edit and create tasks until everything ends up in Done",
            "other", "purple", "gradient", AllowNewTasks: true,
            [
                new(null, "Start here",
                [
                    High("Drag this task to Done",
                        """
                        Each card is a task, and each column is a stage. When something moves forward, you drag its card to the next column.

                        On a phone, hold your finger on the card for a moment before dragging.
                        """),
                    High("Open a task and change something",
                        """
                        Click the card to see the details. You can change the title, description, priority and status right there.

                        Then click Save, or press Ctrl S.
                        """),
                    High("Create your first task",
                        """
                        Use the New Task button at the top, or press the N key. It goes into the first column of the board.

                        Tip: start the title with a verb. "Call the dentist" helps more than "Dentist".
                        """),
                ]),
                new(null, "Make it yours",
                [
                    Medium("Rename a column",
                        "Click its name, type the new one and press Enter. In the Main project the columns are fixed; in all the others you can change them."),
                    Medium("Add a column",
                        "The Add column button is at the top of the board. A Waiting column, for example, sets apart what depends on someone else."),
                    Medium("Sort the tasks in a column",
                        "Click the column's three dots. The same menu is where you delete a column you don't use."),
                    Low("Choose the app's theme and color",
                        "It's in Settings, under Appearance."),
                ]),
                new(null, "Go further",
                [
                    Medium("Attach a file to a task",
                        "Open the task and click Attach file. For an image, you can paste it with Ctrl V straight into the description."),
                    Medium("Invite someone to the board",
                        """
                        1. In the side menu, add the person as a collaborator using their code.
                        2. In My Projects, click the add person icon on the project's card.
                        3. They get the invite under the bell and join once they accept.
                        """),
                    Low("Use the keyboard",
                        "B opens search, N creates a task and P takes you to My Projects. Press A to see all the shortcuts."),
                    Low("Use another template from the Marketplace",
                        "Using a template creates a copy of your own in My Projects. You can change everything in it: the original stays the same."),
                ]),
                Done("Done"),
            ])),

        new("change-your-life", new(
            "Start changing your life",
            "One small habit at a time, repeated until it gets easy. No trying to change everything at once",
            "personal", "teal", "gradient", AllowNewTasks: true,
            [
                new(null, "First step",
                [
                    Low("How to use this board",
                        """
                        Do the tasks in this column once, to choose where to start.

                        Then pull a habit from Habit ideas into Practicing. When it no longer takes effort, move it to Now a habit and pull the next one.
                        """),
                    High("Write down what you want to change",
                        "One sentence is enough. Example: I want more energy in the morning. Note it here in the description, to reread on hard days."),
                    High("Choose just one habit",
                        "The smallest one possible. Two minutes a day already count, because at first what matters is repeating it."),
                    Medium("Tie the habit to something you already do",
                        "Example: after brushing my teeth, I stretch for two minutes. The old routine becomes the reminder for the new one."),
                    Low("Tell someone you trust",
                        "Knowing that someone will ask about it helps you not give up in the first week."),
                ]),
                new(null, "Habit ideas",
                [
                    Medium("Drink a glass of water when I wake up", "Leave the glass ready the night before."),
                    Medium("Walk for 10 minutes", "Walking to the store counts."),
                    Medium("Go to bed and wake up at the same time", "Start with the time you wake up: it's easier to control."),
                    Low("Read 5 pages", "Leave the book where your phone usually sits."),
                    Low("Write down one good thing about the day", ""),
                    Low("Put my phone away half an hour before bed", "Charging it away from the bed already solves most of it."),
                ]),
                new(null, "Practicing",
                [
                    Medium("Sunday review",
                        """
                        Answer here, every week:
                        - How many days did I do it?
                        - What got in the way?
                        - Do I need to make the habit smaller?

                        Missed a day? Just don't miss two in a row.
                        """),
                ]),
                new(null, "Now a habit", []),
            ])),

        new("get-out-of-debt", new(
            "Get out of debt",
            "Find out how much you owe, negotiate calmly and pay off one debt at a time",
            "finance", "red", "solid", AllowNewTasks: true,
            [
                new(null, "Find out",
                [
                    Low("How to use this board",
                        """
                        Do the tasks in this column to see how big the problem is.

                        Then create a task for each debt, with the amount and the interest in the description. It moves across the board: Negotiate, Paying and, finally, Paid off.
                        """),
                    High("List every debt",
                        """
                        For each one, write down:
                        - Who you owe
                        - How much is left to pay
                        - The interest rate
                        - Whether it's already overdue

                        Include credit cards, overdrafts, store credit and what you owe family.
                        """),
                    High("Check your credit report",
                        "It shows the loans and overdue accounts in your name. In many countries you can get it for free: look for the official source, and be wary of anyone who charges for it."),
                    High("Work out how much is left each month",
                        "What comes in, minus housing, food, transportation and basic bills. What's left is the most you can put toward payments."),
                    Medium("Cut one expense this month",
                        "Look at your card statement for subscriptions you don't use. One cut that lasts is worth more than ten you can't keep up."),
                ]),
                new(null, "Negotiate",
                [
                    High("Decide which one to start with",
                        """
                        First, whatever could cut off an essential service or cost you something you own: rent, power, water, a mortgage or car loan.

                        Then, the one with the highest interest. It's almost always a credit card or an overdraft.
                        """),
                    High("Ask the lender for an offer",
                        "Reach out yourself, through the official channel. Say how much you can pay and ask for both a lump-sum price and a payment plan. You don't have to accept on the spot."),
                    Medium("Compare the total, not just the payment",
                        "A small payment over a long time can cost a lot more. Multiply the payment by the number of months before you agree."),
                    Medium("Check who you're paying",
                        "Before you pay, make sure the name on the account really is the lender's. Fake settlement scams are common."),
                    Low("Get help if the numbers don't add up",
                        "If paying everything means going without the basics, look for a consumer protection agency or a nonprofit credit counselor. Many give advice for free."),
                ]),
                new(null, "Paying",
                [
                    Medium("Make this month's payments",
                        "Set the due date for right after the day you get paid. That way the money goes out before it turns into something else."),
                    Medium("Don't take on new debt",
                        "While you pay off the old ones, use a debit card or cash. Leaving the credit card at home helps."),
                ]),
                new(null, "Paid off",
                [
                    Low("Keep the receipts",
                        "When you pay off a debt, attach the receipt to its task and move it here. A few weeks later, check that your credit report shows it as paid."),
                ]),
            ])),

        new("plan-the-week", new(
            "Weekly planner",
            "Get everything out of your head, choose what matters and know what to do each day",
            "personal", "blue", "gradient", AllowNewTasks: true,
            [
                new(null, "Inbox",
                [
                    Low("How to use this board",
                        """
                        Everything that comes up goes here first, without much thought.

                        Once a week, move to This week only what fits in it. In the morning, pull up to three tasks into Today.
                        """),
                    High("Empty your head",
                        "Create a task for each thing, big or small. Ten minutes is enough."),
                    Medium("Look over the calendar for the next 7 days",
                        "Appointments take up the week too. Account for them before choosing the rest."),
                ]),
                new(null, "This week",
                [
                    High("Choose the week's 3 priorities",
                        "Ask yourself: if only three things went right, which would they be? Set those to high priority."),
                    Medium("Set aside time to rest",
                        "Put it on the board like any other task. What has no place in the week doesn't happen."),
                ]),
                new(null, "Today",
                [
                    Medium("Do the most important one first",
                        "Before opening your messages, if you can."),
                ]),
                new(null, "Waiting on someone",
                [
                    Low("Note who it depends on and when to follow up",
                        "Move here whatever is stuck because of someone else. In the description, write their name and the day to ask again."),
                ]),
                Done("Done"),
            ])),

        new("monthly-bills", new(
            "Monthly bills",
            "See at a glance what's left to pay, what's scheduled and what's done",
            "finance", "green", "solid", AllowNewTasks: true,
            [
                new(null, "To pay",
                [
                    Low("How to use this board",
                        """
                        Delete what you don't have and write the due date in each bill's title. Example: Internet, due the 10th.

                        Move to Scheduled what you've already set up at the bank, and to Paid what has left your account. When the month turns, drag everything back here.
                        """),
                    High("Rent or mortgage", ""),
                    High("Electricity", ""),
                    High("Water", ""),
                    High("Credit card",
                        "Pay the full balance whenever you can. Whatever rolls over to the next month is charged some of the highest interest there is."),
                    Medium("Internet", ""),
                    Medium("Cell phone", ""),
                    Medium("Building or HOA fees", ""),
                    Low("Subscriptions", "List them all here in the description. Seeing them together helps you decide which to cancel."),
                ]),
                new(null, "Scheduled",
                [
                    Low("Set up autopay for fixed bills",
                        "Bills that cost about the same every month are good candidates. Keep checking the amount charged."),
                ]),
                new(null, "Paid",
                [
                    Low("Attach the receipts",
                        "Open the bill's task and attach the file. It's easy to find if someone charges you again."),
                ]),
            ])),

        new("enem", new(
            "Pass your entrance exam",
            "Study by subject, review before you forget and write an essay every week",
            "studies", "blue", "solid", AllowNewTasks: true,
            [
                new(null, "To study",
                [
                    Low("How to use this board",
                        """
                        Each task is a topic. Study one, do some exercises on it and move it to Review. Did well in the review? It goes to Mastered.

                        The list is a starting point with topics that often come up. Swap them for the ones on your exam and create tasks for your weak spots.
                        """),
                    High("Math: percentages, ratios and proportions", "The basis for much of the exam, science questions included."),
                    High("Math: reading charts and tables", ""),
                    High("Language: reading comprehension", "Practice reading the question before the text."),
                    Medium("Math: linear and quadratic functions", ""),
                    Medium("Math: plane and solid geometry", ""),
                    Medium("Biology: ecology", ""),
                    Medium("Chemistry: stoichiometry", ""),
                    Medium("Physics: energy and electricity", ""),
                    Medium("History: the 20th century in your country", ""),
                    Medium("Geography: urbanization and the environment", ""),
                    Low("Philosophy and sociology: citizenship and work", ""),
                ]),
                new(null, "Studying",
                [
                    High("Essay of the week",
                        """
                        Write an argumentative essay within the length and time your exam gives you.

                        Look up the scoring criteria and use them as a checklist. Ask someone to correct it and rewrite the weak parts.
                        """),
                    High("Work through a past exam",
                        "Look for past papers and answer keys on the exam's official website. Time yourself, like on the day, and note the topics you got wrong."),
                ]),
                new(null, "Review",
                [
                    Medium("Redo the questions I got wrong",
                        "Without looking at the answer. If you get it wrong again, the topic goes back to To study."),
                ]),
                new(null, "Mastered", []),
            ])),

        new("final-paper", new(
            "Thesis without the panic",
            "From topic to defense, with the steps in order and a place for what's with your advisor",
            "studies", "purple", "dashed", AllowNewTasks: false,
            [
                new("todo", "To Do",
                [
                    Low("How to use this board",
                        """
                        The tasks are in the order they usually happen. Pull one or two at a time into In Progress.

                        Sent something to your advisor? Move it to With my advisor and work on another part while you wait.
                        """),
                    High("Read your school's thesis guidelines",
                        "Deadlines, format and page count vary from program to program. Attach the guidelines to this task."),
                    High("Choose the topic and write the question",
                        "A good topic fits in one question you can answer in time. If it takes three, it's too big."),
                    High("Agree on dates with your advisor",
                        "Decide how often you'll talk and when they need to receive each part."),
                    Medium("Find your sources",
                        "Google Scholar, your library's databases and your school's repository are good places to start. Save the link and the citation for everything you read."),
                    Medium("Define the methodology", "How you'll answer the question: interviews, data, a review of the literature, an experiment."),
                    Medium("Write the literature review", ""),
                    Medium("Collect and analyze the data", ""),
                    Medium("Write the results", ""),
                    Medium("Write the conclusion and, last of all, the introduction",
                        "It's easier to introduce the work once you know how it ends."),
                    Medium("Check the formatting style", "Citations, references, margins and page numbers, in the style your school asks for. Set aside a whole day for this."),
                    Medium("Make the slides and rehearse out loud", "With a timer, within the time the committee gives you."),
                ]),
                new("in-progress", "In Progress", []),
                new(null, "With my advisor", []),
                Done("Done"),
            ])),

        new("job-search", new(
            "Job search",
            "Track every application, from résumé to offer, without losing a single reply",
            "work", "green", "gradient", AllowNewTasks: true,
            [
                new(null, "Prepare",
                [
                    Low("How to use this board",
                        """
                        Do the tasks in this column before you start sending out résumés.

                        Then create a task for each opening, with the link and the date in the description. Move it along as it progresses.
                        """),
                    High("Update your résumé",
                        "One or two pages. For each job, say what got better because of you, not just what you did."),
                    High("Update your LinkedIn", "Headline, summary and the same dates as your résumé."),
                    Medium("Tell people you know that you're looking",
                        "Say what kind of job you want. Many referrals start with a simple chat."),
                ]),
                new(null, "Want to apply",
                [
                    Medium("Pick 5 openings that suit you",
                        "One task per opening. Tailor your résumé to each one, using the words from the ad that are true for you."),
                ]),
                new(null, "Applied",
                [
                    Low("Follow up on the ones that haven't replied",
                        "After a week or two, a short and polite message is welcome."),
                ]),
                new(null, "Interview",
                [
                    High("Prepare for the interview",
                        """
                        - Reread the company's website and the job description
                        - Have two stories ready: a problem you solved and a mistake that taught you something
                        - Bring three questions to ask
                        """),
                ]),
                new(null, "Offer",
                [
                    Medium("Compare more than the salary",
                        "Benefits, type of contract, hours, commute and room to grow. Ask for the offer in writing."),
                ]),
                new(null, "Not this time", []),
            ])),

        new("content-calendar", new(
            "Content calendar",
            "From idea to published: see what's left to record, edit and post",
            "creative", "pink", "gradient", AllowNewTasks: true,
            [
                new(null, "Ideas",
                [
                    Low("How to use this board",
                        """
                        Each task is a piece of content. It starts here and moves along to Published.

                        Swap these suggestions for your own and write the publishing date in the title. Example: March 12, questions from followers.
                        """),
                    Medium("Answer a question people always ask", "Look at your comments and messages. What one person wonders, many usually do."),
                    Medium("Teach something in 3 steps", ""),
                    Medium("Show behind the scenes", "How you work, mess and all."),
                    Low("Share a mistake and what I learned", ""),
                    Low("Redo an old post that did well", "New format, same idea. People who arrived later haven't seen it yet."),
                ]),
                new(null, "Script",
                [
                    High("Write the first sentence",
                        "It decides whether people stay. Say right away what they'll get out of it."),
                    Medium("Choose a single request for the end", "Comment, save or visit the link. Asking for everything at once waters it down."),
                ]),
                new(null, "Recording",
                [
                    Medium("Record several on the same day", "Lights, sound and set only need to be set up once."),
                ]),
                new(null, "Editing",
                [
                    Medium("Add captions", "Many people watch with the sound off, and people who can't hear need to follow along too."),
                ]),
                new(null, "Published",
                [
                    Low("Note the results after a week",
                        "Write the numbers in each piece's description. At the end of the month, see what the best ones have in common."),
                ]),
            ])),

        new("meal-prep", new(
            "Weekly meal prep",
            "Menu, shopping and cooking in a single day, to eat well without cooking every night",
            "health", "orange", "solid", AllowNewTasks: true,
            [
                new(null, "Menu",
                [
                    Low("How to use this board",
                        """
                        Follow the columns from left to right: choose the dishes, shop and cook.

                        The following week, drag the tasks back and just swap the dishes.
                        """),
                    High("Count how many meals you need", "Example: lunch from Monday to Friday is 5 containers."),
                    High("Choose 2 or 3 dishes",
                        "Build each one with a grain, a protein and vegetables. More than three dishes on your first try is tiring."),
                    Low("See what you already have at home", "Start the menu with whatever is about to expire."),
                ]),
                new(null, "Shopping",
                [
                    High("Grains and pasta", "Rice, beans, lentils, pasta."),
                    High("Protein", "Chicken, beef, eggs, chickpeas, tofu."),
                    High("Vegetables and greens", "Raw leaves don't freeze well: leave the salad for the day itself."),
                    Medium("Freezer-safe containers with lids", ""),
                ]),
                new(null, "Prep day",
                [
                    High("Cook what takes longest first", "Beans and roasts go on first, vegetables in the meantime."),
                    High("Divide into portions", "As soon as the food stops steaming, put the lids on and refrigerate it. Don't leave it cooling on the counter for hours."),
                    Medium("Label with the dish and the date", ""),
                    Medium("Fridge for now, freezer for later",
                        "Keep in the fridge only what you'll eat within 3 days. Freeze the rest. To thaw it, move it to the fridge the night before."),
                ]),
                Done("Ready"),
            ])),

        new("moving-house", new(
            "Moving to a new home",
            "Contract, boxes, movers and change of address, each thing in its own time",
            "home", "orange", "gradient", AllowNewTasks: true,
            [
                new(null, "A month before",
                [
                    Low("How to use this board",
                        "The columns are the deadlines. Move each task to Done when you finish it and, if other people are moving with you, invite them to share the work."),
                    High("Read the contract carefully", "Term, increases, penalties and who pays for what. Attach a copy here."),
                    High("Give notice that you're leaving", "If you rent, you need to give advance notice. How much is in your current contract."),
                    High("Get three moving quotes", "Ask whether they include assembly, packing and insurance. Confirm in writing."),
                    Medium("Donate or sell what isn't coming along", "Every thing less is a box less."),
                    Medium("Gather boxes, tape and newspaper", "Supermarkets and pharmacies often give boxes away."),
                ]),
                new(null, "A week before",
                [
                    High("Set up power, water, gas and internet at the new home", "Internet can take days to install. Request it first."),
                    High("Pack room by room", "Write on each box the room and what's inside. Books go in small boxes."),
                    Medium("Change your address", "Bank, work, school, stores and health insurance."),
                    Medium("Pack a bag for the first few days", "Clothes, medicine, chargers, documents and toilet paper."),
                ]),
                new(null, "Moving day",
                [
                    High("Take photos of the old home empty", "It helps if there's any dispute at the move-out inspection."),
                    High("Carry documents and valuables with you", ""),
                    Medium("Check the boxes on arrival", "Number them beforehand and cross them off one by one."),
                ]),
                new(null, "New home",
                [
                    High("Note any damage at the move-in inspection", "With photos and dates, and send it to the agency or the landlord."),
                    Medium("Change the locks", "You don't know who has a copy of the key. If you rent, agree on it with the landlord first."),
                    Medium("Set up the beds and the bathroom first", "The rest can wait until tomorrow."),
                ]),
                Done("Done"),
            ])),

        new("dream-trip", new(
            "Dream trip",
            "Destination, documents, bookings and packing, all sorted before you leave",
            "other", "teal", "dashed", AllowNewTasks: true,
            [
                new(null, "Plan",
                [
                    Low("How to use this board",
                        """
                        Work through one column at a time: Plan, Book and Before you go.

                        Attach tickets and bookings to the tasks, to find everything in one place. Going with someone? Invite them to the board.
                        """),
                    High("Decide how much you can spend", "Transportation, lodging, food, activities and some slack for the unexpected."),
                    High("Choose the destination and the season", "Check the weather and the holidays there. Off-season is usually cheaper."),
                    High("Check which documents you need",
                        "If you're going abroad, see whether you need a visa or vaccines. Many countries ask for a passport valid for at least 6 more months."),
                ]),
                new(null, "Book",
                [
                    High("Tickets", "Compare prices a day or two either side. Check whether checked baggage is included."),
                    High("Lodging", "Look at the location on the map and the cancellation rules before the price."),
                    Medium("Travel insurance", "Some countries require it. Even where they don't, medical care abroad can be expensive."),
                    Low("Activities that sell out", "Only the ones that need a set time. Leave the rest open."),
                ]),
                new(null, "Before you go",
                [
                    High("Set aside documents and a digital copy", ""),
                    Medium("Tell your bank or enable your card for use abroad", ""),
                    Medium("Download maps to use offline", ""),
                    Medium("Pack your bag", "Medicine you take regularly goes in your carry-on, with the prescription."),
                    Low("Arrange who looks after the house, the plants and the pets", ""),
                ]),
                new(null, "During the trip",
                [
                    Low("Places to see", "Create a task for each one and move it to Done after you visit."),
                ]),
                Done("Done"),
            ])),
    ];
}
