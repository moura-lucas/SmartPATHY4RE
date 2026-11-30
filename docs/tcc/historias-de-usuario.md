**US1 - AI API Connection**

---

- As a **user**,
- I want the platform to **communicate internally with an LLM**
- **To generate personas and requirements** without needing to manually write or execute prompts.

---

**AC1.1 - Secure key configuration**
Given that the LLM API key is set in the backend's GEMINI_API_KEY environment variable,
when the backend starts,
then the key must be read solely from the environment and must never appear in the source code, repository, logs, or responses sent to the frontend.

**AC1.2 - Explicit configuration failure**
Given that the GEMINI_API_KEY variable is not set,
when the backend starts,
then it must terminate with a clear error message indicating the missing variable.

**AC1.3 - Backend-only calls**
Given that the user is using the platform,
when any AI generation is requested,
then the call to the LLM must originate only from the backend, and the frontend must not have direct access to the LLM API.

**AC1.4 - Structured and validated response**
Given that the backend has sent a prompt to the LLM requesting a JSON response,
when the response arrives,
then it must be converted and validated against the expected schema before being used or saved.

**AC1.5 - Retry on temporary failures**
Given that the LLM call failed due to a timeout, rate limit (HTTP 429), server error (HTTP 5xx), or a response that does not match the schema,
when this occurs,
then the backend must retry up to 3 times, with an increasing interval between attempts.

**AC1.6 - Timeout**
Given that an LLM call is in progress,
when it exceeds 60 seconds without a response,
then the call must be cancelled and counted as a failure, triggering the rule in AC1.5.

**AC1.7 - Error handled for the user**
Given that all attempts have failed,
when the backend responds to the frontend,
then the response must have an error HTTP status (e.g., 502) and an understandable message, without exposing internal details such as stack traces, keys, or prompts.

**AC1.8 - Isolated and testable integration**
Given that the LLM integration resides in a dedicated backend module,
when automated tests run,
then it must be possible to replace the LLM with a mock, without making actual API calls.

**US2 - Project creation**

---

- As a **user**,
- I want to **register a project** by providing the name, domain, application description, and additional context,
- **In order to supply the context** from which the persona will be generated.

---

**AC2.1 - Accessing the form**
Given the user is on the dashboard,
when they click "New Project",
then they must see the creation form with the following fields: project name, application domain, description, additional context, persona name, persona age, and technology experience level.

**AC2.2 - Mandatory fields**
Given the user is filling out the form,
when they attempt to submit without a name, domain, description, or experience level,
then the submission must be blocked, and each missing field must display an error message.

**AC2.3 - Optional fields**
Given the user has filled in all mandatory fields,
when they leave the additional context, persona name, and persona age blank,
then the project must be created successfully.

**AC2.4 - Validation rules**
Given the user has filled out the form,
when the data is validated,
then the following rules must apply:

- name: up to 120 characters;
- domain: up to 80 characters;
- description and additional context: up to 5000 characters each;
- age: integer between 1 and 120;
- experience level: "low", "moderate", or "high";
- leading and trailing whitespace removed from text fields.

**AC2.5 - Backend validation**
Given a POST /projects request reaches the backend with invalid data, even without passing through the frontend,
when the backend processes the request,
then it must respond with HTTP 400 indicating the invalid fields and not save any data.
The same rules as the frontend must be applied, based on the shared schema.

**AC2.6 - Persistence**
Given that the data is valid,
when the project is created,
then it must be saved to the database with a unique identifier and creation date, and the backend must respond with HTTP 201 containing the created project's data.

**AC2.7 - Flow continuity**
Given that the project has been created,
when the user clicks "Generate PATHY Persona",
then the persona generation flow (US3) must begin for that project.

**AC2.8 - Cancellation**
Given that the user is on the form,
when they click "Cancel",
then they must return to the dashboard without any project being created.

**US3 - PATHY persona generation (SmartPATHY)**

---

- As a **user**,
- I want to **automatically generate a PATHY persona** based on the project and the characteristics I provide (name, age, technology experience level)
- To **represent the stakeholder without** having to build the persona manually.

---

**AC3.1 - Triggering generation**
Given that a project has been created,
when the user requests persona generation (POST /projects/:id/generate-persona),
then the backend must construct the SmartPATHY prompt using the application context (name, domain, description, and additional context) and the provided persona characteristics, and send it to the LLM via the US1 integration.

**AC3.2 - Complete persona structure**
Given that the LLM has responded successfully,
when the response is validated,
then the persona must include a name, age, experience level, and all fields from the PATHY template:

- Who: W1 to W4;
- Context: C1;
- Experience with Technology: E1 to E7;
- Problems: P1 and P2;
- Existing Solutions: S1 to S3.
- No field may be empty.

**AC3.3 - Adherence to user inputs**
Given that the user provided the persona's name, age, and/or experience level,
when the persona is generated,
then it must use exactly those values.

**AC3.4 - Automatic filling of omitted data**
Given that the user did not provide the persona's name or age,
when the persona is generated,
then the LLM must suggest values ​​consistent with the application context.

**AC3.5 - Consistency with experience level**
Given that the project has a defined experience level,
when the persona is generated,
then the prompt must instruct the LLM to reflect that level in the responses for the Experience with Technology section (E1 to E7).
This consistency is ensured by the instruction within the prompt, rather than by automatic verification of the response.

**AC3.6 - Persistence**
Given that the persona has been generated and validated,
when generation completes,
then the persona must be saved to the database linked to the project, and the backend must respond with the persona data.

**AC3.7 - Processing indicator**
Given that the user has requested generation,
when it is in progress,
then the interface must display a loading indicator and the generation button must be disabled to prevent duplicate requests.

**AC3.8 - Generation failure**
Given that generation failed after exhausting the attempts defined in US1,
when the error is returned to the frontend,
then the user must see an error message with an option to try again, and the project data must remain intact.

**AC3.9 - Redirection to the persona**
Given that the persona has been successfully generated,
when generation completes,
then the user must be taken to the persona view screen (US4).

**US4 - Viewing the PATHY persona**

---

- As a **user**,
- I want to **view the generated persona organized into the sections** Who, Context, Experience with Technology, Problems, and Existing Solutions,
- In order to **analyze the stakeholder** according to the framework's structure.

---

**AC4.1 - Accessing the persona**
Given that the project already has a generated persona,
when the user opens the project persona screen,
then the frontend must fetch the data from the backend (GET /projects/:id/persona) and display it.

**AC4.2 - Identification header**
Given that the persona has been loaded,
when the screen is displayed,
then the top section must show the persona's name, age, and technology experience level, as well as the name of the project (application context) to which it belongs.

**AC4.3 - Organization of template sections**
Given that the persona has been loaded,
when the screen is displayed,
then the data must appear divided into the five sections of the PATHY template, in this order: Who, Context, Experience with Technology, Problems, and Existing Solutions.

**AC4.4 - Code and label for each field**
Given that a section is displayed,
when the user reads its fields,
then each field must show the code (e.g., W1, E5), the label (e.g., "Profession"), and the generated response, following the order in the catalog.
The codes and labels must come from the shared catalog (PATHY_FIELDS) rather than being duplicated in the frontend.

**AC4.5 - Complete persona**
Given that the persona has been loaded,
when the screen is displayed,
then all 17 fields (W1–W4, C1, E1–E7, P1–P2, S1–S3) must be visible, with none omitted.

**AC4.6 - Project without a persona**
Given that the project does not yet have a persona,
when the user attempts to open the persona screen,
then the backend must return an HTTP 404 response, and the interface must inform the user that no persona exists and offer the "Generate PATHY Persona" button (US3).

**AC4.7 - Non-existent project**
Given that the provided identifier does not correspond to any project,
when the screen is accessed,
then the interface must display a "project not found" message and a link back to the dashboard.

**AC4.8 - Navigation from the persona**
Given that the user is viewing the persona,
when looking at the screen's actions,
then they must see the "Generate Requirements" button (which initiates US5) and the "Back to project" button.

**AC4.9 - Readability of long text**
Given that a field contains long text,
when it is displayed,
then the text must appear in full—with line breaks, without truncation, and without horizontal scrolling—even on narrow screens.

## **US5 - Requirement generation (PATHY4RE)**

- As a **user**,
- I want to **generate functional and non-functional requirements** based on the persona and project context,
- In order to **obtain a starting point** for the software specification.

---

**AC5.1 - Precondition: existing persona**
Given that the project does not yet have a persona,
when someone requests requirement generation (POST /projects/:id/generate-requirements),
then the backend must respond with HTTP 409 stating that the persona must be generated first, without calling the LLM.

**AC5.2 - Use of the current persona**
Given that the project has a persona,
when requirement generation is requested,
then the PATHY4RE prompt must use the version of the persona saved in the database at that moment—including edits made by the user (US7)—along with the application context: name, domain, description, and additional context.

**AC5.3 - Both requirement types**
Given that the LLM has responded successfully,
when the response is validated,
then it must contain at least one functional requirement and at least one non-functional requirement.

**AC5.4 - Structure of each requirement**
Given that the response is being validated,
when each requirement is checked,
then it must have:

- a code in the format FR<n> for functional or NFR<n> for non-functional requirements, consistent with the type;
- a non-empty description;
- a MoSCoW classification: must, should, could, or won't;
- a priority: high, medium, or low;
- at least one valid PATHY code in the "derived from" field.

**AC5.5 - Unique codes**
Given that the response is being validated,
when the codes are verified,
then there cannot be two requirements with the same code in the project.

**AC5.6 - Invalid response**
Given that the LLM response failed CA5.3, CA5.4, or CA5.5,
when this occurs,
then it must be discarded and counted as a failure, following the retry rule from US1 (CA1.5).

**AC5.7 - Persistence**
Given that the requirements have been generated and validated,
when generation finishes,
then all of them must be saved to the database linked to the project in a single transaction. Either all are saved, or none.

**AC5.8 - New generation**
Given that the project already has requirements,
when the user requests a new generation via this feature,
then the interface must warn that the current requirements will be replaced and ask for confirmation. Only after confirmation should the old requirements be swapped for the new ones.
Adding requirements without losing existing ones is the responsibility of US13.

**AC5.9 - Processing indicator**
Given that generation has been requested,
when it is in progress,
then the interface must show a loading indicator, and the "Generate Requirements" button must be disabled.

**AC5.10 - Generation failure**
Given that generation failed after exhausting retry attempts,
when the error reaches the frontend,
then the user must see a message with an option to try again, and the persona and any previous requirements must remain intact.

**AC5.11 - Redirection**
Given that the requirements have been successfully generated,
when generation finishes,
then the user must be taken to the requirements screen (US6).

## **US6 - View requirements with priority and traceability**

- As a **user**,
- I want to **view requirements categorized into functional and non-functional types**, including their code, MoSCoW classification, priority, and the originating persona
- So that I can **prioritize work and understand the rationale** behind each requirement.

---

**AC6.1 - Accessing requirements**
Given that the project has generated requirements,
when the user opens the requirements screen,
then the frontend must fetch them from the backend (GET /projects/:id/requirements) and display them.

**AC6.2 - Summary panel**
Given that the requirements have been loaded,
when the screen is displayed,
then the top section must show:

- the application context (project name and description);
- the persona used (name, age, profession, and experience level);
- the number of functional requirements;
- the number of non-functional requirements.

**AC6.3 - Separation by type**
Given that the requirements have been loaded,
when the screen is displayed,
then there must be two separate tables: one for functional requirements and another for non-functional ones.

**AC6.4 - Table columns**
Given that a requirements table is displayed,
when the user reads its rows,
then each row must show the code, description, MoSCoW classification, priority, and "derived from" field.

**AC6.5 - Sorting**
Given that the requirements are displayed,
when the table is rendered,
then the rows must follow the numerical order of the code. For example, FR2 comes before FR10.

**AC6.6 - Accessible priority highlighting**
Given that a priority is displayed,
when the user views it,
then it must feature a specific color (for high, medium, and low) as well as the text label. The information must not rely solely on color.

**AC6.7 - Traceability to the persona**
Given that a requirement is displayed,
when the user hovers over (or focuses via keyboard) a code in the "derived from" column—such as C1—
then they must see the label of the corresponding persona field, retrieved from the PATHY_FIELDS catalog (e.g., "C1 — Routine tasks using applications").

**AC6.8 - Project without requirements**
Given that the project has a persona but does not yet have requirements,
when the user opens the requirements screen,
then the interface must indicate that there are no requirements and offer a "Generate Requirements" button (US5).

**AC6.9 - Navigation**
Given that the user is viewing the requirements,
when looking at the screen's actions,
then they should see a breadcrumb trail and a button to return to the project persona, as shown in Figure 30: Projects › Project › Persona › Requirements.

**US7 - Persona review and editing**

---

- As a **user**,
- I want to **edit the fields of the generated persona** before generating requirements,
- In order to **correct or refine information and ensure that** the requirements are based on a persona I have validated.

---

**AC7.1 - Section-based editing**
Given that the user is viewing the persona (US4),
when they click "Edit" on one of the five sections,
then the fields in that section must become editable, pre-filled with the current values. The other sections remain read-only.

**AC7.2 - Validation**
Given that the user is editing a section,
when they attempt to save with an empty field,
then the save action must be blocked, and the pending field must display an error message.
The backend (PUT /projects/:id/persona) must apply the same rule via the shared schema and return an HTTP 400 response for invalid data.

**AC7.3 - Saving**
Given that the edited data is valid,
when the user clicks "Save",
then the changes must be saved to the database, the section must revert to read-only mode displaying the new values, and a confirmation message must appear.

**AC7.4 - Cancellation**
Given that the user is editing a section,
when they click "Cancel",
then the changes must be discarded, and the section must revert to read-only mode with the previous values.

**AC7.5 - Outdated requirements warning**
Given that the project already has generated requirements,
when the user saves a change to the persona,
then the interface must warn that the existing requirements were generated based on the previous version of the persona and suggest regenerating the requirements (US5).

## **US8 - Project Dashboard**

- As a **user**,
- I want to **view my projects on a dashboard showing the progress of each one** (e.g., persona generated, requirements generated)
- So that I can **resume work and manage multiple projects** in one place.

---

**AC8.1 - Project list**
Given that the user has registered projects,
when they open the dashboard,
then they should see the projects sorted from newest to oldest. Each entry must display the name, domain, creation date, current stage ("Created", "Persona generated", or "Requirements generated"), and the number of requirements.

**AC8.2 - General indicators**
Given that the user is on the dashboard,
when the page loads,
then the top section must display the total number of projects, generated personas, and generated requirements.

**AC8.3 - Resume where left off**
Given that a project appears in the list,
when the user clicks "Continue",
then they should be taken to the next pending stage for that project:

- no persona: persona generation screen;
- with persona but no requirements: persona screen;
- with requirements: requirements screen.

**AC8.4 - New project**
Given that the user is on the dashboard,
when they click "New Project",
then they should be taken to the project creation form (US2).

**AC8.5 - Empty dashboard**
Given that the user does not yet have any projects,
when they open the dashboard,
then they should see a welcome message explaining the workflow stages (create project, generate persona, generate requirements, export) and a prominent "New Project" button.

## **US9 - JSON Export**

- As a **user**,
- I want to **export the persona and requirements** in JSON format
- To **integrate the artifacts** with other software engineering tools.

---

AC9.1 - File download
Given that the project has at least one generated persona,
when the user clicks "Export JSON" (`GET /projects/:id/export?format=json`),
then the browser must download a file named `<project-name>-<date>.json`.

AC9.2 - Exported content
Given that the file has been downloaded,
when the user opens it,
then it must contain:

- project data (name, domain, description, and additional context);
- the complete persona, including fields W1 through S3;
- all requirements, including code, type, description, MoSCoW, priority, and "derived from";
- the export date.

**AC9.3 - Structure compatible with the shared schema**
Given that the file has been generated,
when it is validated against the schemas in the shared `package` (`personaSchema` and `requirementSchema`),
then the exported persona and requirements must pass validation so that other tools can consume the file.

**AC9.4 - Readable format**
Given that the file has been generated,
when it is opened in a text editor,
then it must be in UTF-8 format, with accents preserved and content indented.

**AC9.5 - Project without a persona**
Given that the project does not yet have a persona,
when the user is on the project screen,
then the "Export JSON" option must be disabled and explain the reason.
A direct request to the endpoint must return HTTP 409.

## **US10 - PDF Export**

- As a **user**,
- I want to **export the persona and requirements** into a PDF report
- To **document and share the results** with the team and stakeholders.

---

**AC10.1 - File download**
Given that the project has at least one generated persona,
when the user clicks "Export PDF" (GET /projects/:id/export?format=pdf),
then the browser must download a file named <project-name>-<date>.pdf.

**AC10.2 - Report content**
Given that the PDF has been downloaded,
when the user opens it,
then it must contain, in this order:

- a header with project details and the generation date;
- the persona organized into the five PATHY sections, with the code, label, and response for each field;
- two requirements tables—one for functional and one for non-functional requirements—including code, description, MoSCoW, priority, and "derived from" fields.

**AC10.3 - Document layout**
Given that the PDF has been generated,
when viewed or printed,
then it must be in A4 format with page numbering. Long text must wrap without being cut off, and no table row may be split across two pages.

**AC10.4 - Correct accentuation**
Given that the project content contains accented or special characters (e.g., "ção", "é", "ü"),
when the PDF is generated,
then these characters must appear correctly.

**AC10.5 - Project without persona or requirements**
Given that the project does not yet have a persona,
when the user is on the project screen,
then the "Export PDF" option must be disabled, and a direct request to the endpoint must return HTTP 409.
If a persona exists but there are no requirements, the PDF must be generated containing only the persona, with a note indicating that the requirements have not yet been generated.

## **US11 - AI processing tracking**

- As a **user**,
- I want to **see the generation progress** (loading, completed, error) and **be able to retry** if it fails,
- So I am **not left without feedback during long-running** LLM calls.

---

**AC11.1 - Step-by-step progress message**
Given that an AI generation has been requested (persona or requirements),
while it is in progress,
the interface must display a loading indicator and a message regarding the current step (e.g., "Generating PATHY persona..." or "Generating requirements from the persona..."). Actions that would trigger a new generation must be disabled.

**AC11.2 - Delay notification**
Given that the generation is taking longer than 20 seconds,
once this time threshold is exceeded,
the interface must display the elapsed time and notify the user that the operation may take up to approximately 1 minute.

**AC11.3 - Error with understandable cause**
Given that the generation has failed after exhausting all attempts,
when the error is displayed,
the message must indicate the cause in plain language, without technical details:

- AI service unavailable;
- usage limit reached;
- invalid AI response.

**AC11.4 - Retry without rework**
Given that a generation has failed,
when the user clicks "Retry,"
the same generation request must be resubmitted using the previously provided data, without requiring the user to fill in any information again.

**AC11.5 - Protection against accidental exit**
Given that a generation is in progress,
when the user attempts to leave the page (close the tab, reload, or navigate to another screen),
the browser must request confirmation, warning that the generation result may be lost.

## **US12 - Generate a new persona with a different experience level**

- As a **user**,
- I want to **generate another persona for the same project with a different experience level** (low, moderate, or high)
- To **account for stakeholders** with distinct technological profiles.

---

**AC12.1 - Request new persona**
Given that the project already has at least one persona,
when the user clicks "Generate new persona,"
then they must be able to choose the experience level (low, moderate, or high) and, optionally, provide a name and age. The application context must be reused from the project without needing to be re-entered.

**AC12.2 - Preservation of previous personas**
Given that a new persona has been successfully generated,
when it is saved,
then it must be added to the project without replacing or altering existing personas.

**AC12.3 - Switching between personas**
Given that the project has more than one persona,
when the user is on the persona screen,
then they must see the list of project personas—showing each one's name and experience level—and be able to switch between them.

**AC12.4 - Requirements linked to the persona**
Given that the project has more than one persona,
when the user generates requirements (US5),
then the requirements must be generated based on the selected persona and linked to it. The requirements screen (US6) must display the requirements for the selected persona.

**AC12.5 - Persona deletion**
Given that the project has more than one persona,
when the user deletes one of them and confirms the action,
then the persona and its derived requirements must be removed.
The project cannot be left without any personas as a result of this action; deletion of the last remaining persona must be blocked.

## **US13 - Generation of additional requirements**

- As a **user**,
- I want to **request additional requirements for a project** that already has generated requirements,
- In order to **expand the specification's coverage** without losing the existing ones.

---

**AC13.1 - Request more requirements**
Given that the selected persona already has generated requirements,
when the user clicks "Generate more requirements" on the requirements screen (US6),
then new requirements must be generated for that persona and added to the existing ones, without replacing or altering any of them.

**AC13.2 - Avoid repetition**
Given that additional generation has been requested,
when the prompt is constructed,
then it must include the requirements the persona already has and instruct the LLM not to repeat them and to cover aspects not yet addressed.
This is ensured by the prompt instruction, rather than by automatic similarity checking.

**AC13.3 - Continuous numbering**
Given that the new requirements have been validated,
when they are saved,
then codes must be assigned by the backend continuing the existing sequence (e.g., if the last functional requirement is FR8, the next is FR9), without conflicting with codes already in use.

**AC13.4 - Failure preserves existing data**
Given that the additional generation failed or the response did not pass the validation in US5 (CA5.3 to CA5.5),
when the error is displayed,
then no new requirements must be saved, and the existing ones must remain intact.

**AC13.5 - Highlighting new requirements**
Given that the additional generation has completed successfully,
when the requirements screen is updated,
then the newly generated requirements must appear marked as "new," and the counts of functional and non-functional requirements must reflect the new total.

## **US14 - Editing and removing requirements**

- As a **user**,
- I want to **edit or delete** generated requirements
- To **discard irrelevant items and adjust** the wording before exporting.

---

**AC14.1 - Editing a requirement**
Given that the user is viewing the requirements,
when they click "Edit" on a requirement,
then they must be able to change the description, MoSCoW classification, priority, and "derived from" codes. The "derived from" codes must be selected from a list of PATHY codes (W1 to S3).
The requirement code and type (functional or non-functional) cannot be edited.

**AC14.2 - Validation**
Given that the user is editing a requirement,
when they attempt to save with an empty description or without any "derived from" codes,
then the save action must be blocked, displaying an error message on the field.
The backend (`PATCH /requirements/:id`) must enforce the same rule via the shared schema and return an HTTP 400 response for invalid data.

**AC14.3 - Removal with confirmation**
Given that the user wants to remove a requirement,
when they click "Delete" and confirm the action,
then the requirement must be removed from the database (`DELETE /requirements/:id`) and the on-screen counts must be updated.
If the user cancels the confirmation, nothing should be changed.

**AC14.4 - Stable codes**
Given that a requirement has been removed,
when the list is updated,
then the remaining requirements must retain their codes, without renumbering. Gaps in the sequence are acceptable (e.g., FR1, FR3) to avoid breaking references already made in exported documents.

**AC14.5 - Identification of manual changes**
Given that a requirement has been edited by the user,
when it is displayed on screen or exported,
then it must appear marked as "edited," distinguishing it from requirements kept exactly as the AI ​​generated them.

## **US15 - Selection of exported content**

- As a **user**,
- I want to **choose what is included in the export** (functional requirements, non-functional requirements, and/or personas) and **view a summary** before exporting,
- So that I can **generate documents** containing only what I need.

---

**AC15.1 - Export screen**
Given that the project has at least one persona,
when the user clicks "Export",
then they must see the export screen (Figure 31), where they choose one of the available formats. For now, these are PDF and JSON; DOCX and XLSX will be added in US16.

**AC15.2 - Content selection**
Given that the user is on the export screen,
when choosing the content,
then they must be able to independently select or deselect:

- functional requirements;
- non-functional requirements;
- the PATHY persona.

**If the project has more than one persona, the user must be able to choose which ones to include. By default, everything is selected.**

**AC15.3 - Summary before export**
Given that the user is selecting content,
when selecting or deselecting any option,
then the summary must update in real-time, showing the quantity of items of each type and the total to be exported.

**AC15.4 - At least one item**
Given that no content is selected,
when the user looks at the "Export" button,
then the button must be disabled, displaying a message explaining the reason.
The backend must return an HTTP 400 response for a request with no content selected.

**AC15.5 - File containing only selected items**
Given that the user has exported with some content deselected,
when opening the file,
then it must contain only what was selected.
In the JSON output, deselected sections must be omitted rather than sent as empty; this clarifies that they were excluded, rather than simply lacking content.

## **US16 - Export to DOCX and XLSX**

- As a **user**,
- I want to **export the artifacts** to Word and Excel
- So I can **edit and track them** using the tools my team already uses.

---

**AC16.1 - New formats on the export screen**
Given that the user is on the export screen (US15),
when selecting the format,
then DOCX and XLSX must appear as options alongside PDF and JSON, respecting the content selection and summary defined in US15.

**AC16.2 - DOCX structure**
Given that the user has exported to DOCX,
when opening the file in Word or LibreOffice,
then the content must follow the same order as the PDF (CA10.2), with titles using the editor's heading styles (Heading 1, Heading 2) and native, editable requirement tables.
This allows for the generation of a table of contents and the use of the navigation pane.

**AC16.3 - XLSX structure**
Given that the user has exported to XLSX,
when opening the file,
then each selected content item must appear on its own worksheet: "Functional Requirements," "Non-Functional Requirements," and "Persona."
In the requirements worksheets, each row represents a requirement, using the columns from US6. "Derived from" codes appear as text (e.g., "C1, P2").

**AC16.4 - Ready-to-use worksheet**
Given that the XLSX file has been opened,
when the user navigates through the worksheets,
then the header row must be frozen with active filters, and columns must have a readable width, with text wrapping enabled for descriptions.

**AC16.5 - Compatibility**
Given that the DOCX or XLSX file has been downloaded,
when opened in Microsoft Office or LibreOffice,
then it must open without corruption or repair warnings, with correct character encoding (accents preserved) and a filename following the pattern `<project-name>-<date>.<extension>`.

**US17 - Project Management**

---

- As a **user**,
- I want to **edit project details and delete** the project,
- So that I can **keep my dashboard organized and up to date**.

---

**AC17.1 - Editing project data**
Given that the user is on the project screen,
when they click "Edit project",
then they must be able to change the name, domain, description, and additional context, subject to the same validation rules as US2 on both the frontend and backend (`PATCH /projects/:id`, HTTP 400 for invalid data).
Persona data (name, age, and experience level) is not edited here, as it belongs to each generated persona (US12).

**AC17.2 - Warning regarding previously generated artifacts**
Given that the project already has personas or requirements,
when the user saves a change to the project context,
then the interface must warn that existing artifacts were generated based on the previous context. Nothing should be automatically regenerated.

**AC17.3 - Deletion with confirmation**
Given that the user wants to delete a project,
when they click "Delete",
then they must see a confirmation indicating how many personas and requirements will be removed along with it. The deletion proceeds only if they confirm.

**AC17.4 - Complete removal**
Given that the user has confirmed the deletion,
when the backend processes the request (`DELETE /projects/:id`),
then the project, its personas, and its requirements must be removed in a single transaction, and the backend must respond with HTTP 204.
The project must disappear from the dashboard, and the general indicators (AC8.2) must be updated.

**AC17.5 - Accessing a deleted project**
Given that a project has been deleted,
when someone attempts to access it via an old link or URL,
then the backend must respond with HTTP 404, and the interface must display the "project not found" message (AC4.7).

**US18 - Registration and authentication**

---

- As a **user**,
- I want to **create an account and log in to the platform**
- So that my projects **remain private and accessible** only to me.

---

**AC18.1 - Registration**
Given that the visitor does not have an account,
when registering with a name, email, and password,
then the account must be created if the email is valid and not already in use, and the password is at least 8 characters long.
The password must be stored only as a hash (bcrypt or argon2), never in plain text. An already registered email must result in an HTTP 409 response.

**AC18.2 - Login**
Given that the user has an account,
when logging in with the correct email and password,
then the user must be authenticated via a session using an httpOnly, secure, and sameSite cookie, and be redirected to the dashboard.
With incorrect credentials, the message must be generic ("invalid email or password"), without revealing which of the two is incorrect.

**AC18.3 - Protected routes**
Given that the visitor is not authenticated,
when attempting to access any platform screen or endpoint other than registration or login,
then the backend must respond with HTTP 401 and the frontend must redirect to the login screen.

**AC18.4 - User isolation**
Given that the user is authenticated,
when listing or accessing projects, personas, requirements, or exports,
then the user must see only their own data.
Attempting to access another user's project must result in an HTTP 404 response, rather than 403, so as not to reveal that the project exists.

**AC18.5 - Logout and expiration**
Given that the user is authenticated,
when clicking "Log out" or when the session remains inactive for more than 7 days,
then the session must be terminated, and the next access attempt must require logging in again.
