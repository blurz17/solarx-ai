# SolarClean AI — End-User Guide

SolarClean AI helps solar-plant operators understand plant performance, estimate expected power, find energy losses, plan panel cleaning, and review short-term production forecasts.

This guide explains how to use the application from the point of signing in through reviewing results and recording cleaning work.

---

## 1. What the application does

SolarClean AI combines your solar-reading data with weather information to help answer practical questions:

- **How is the solar fleet performing?**
- **How much power should the equipment be producing?**
- **Where are losses occurring?**
- **Which panels should be cleaned first?**
- **What production can be expected over the next few days?**
- **Which prediction model is currently being used?**

The normal workflow is:

1. Create an account or sign in.
2. Upload a CSV dataset.
3. Review the validation checks.
4. Process the dataset after it passes validation.
5. Review the dashboard and audit results.
6. Review cleaning recommendations and record completed cleaning.
7. Use the simulator, loss assessment, forecast, and model screens for additional analysis.

---

## 2. Sign in and account setup

### Create an account

On the sign-up screen:

1. Enter your name.
2. Enter your email address.
3. Enter a password.
4. Confirm the password.
5. Accept the terms.
6. Select **Create account**.
7. Continue to sign in.

### Sign in

Enter your email and password, then select **Log in**. If **Remember me** is available and selected, the application can keep your session active on that device.

If the credentials are incorrect, check the email and password and try again. After too many attempts, wait for the displayed retry period before trying again.

### Account settings

Open **Settings** from the navigation menu to:

- Change your display name.
- Update your email address.
- Change your password.
- View workspace information.
- See the number of panels and plants in the workspace.

When changing your password, enter the current password, the new password, and the matching confirmation.

---

## 3. Understanding the navigation menu

The main menu contains:

| Screen | Purpose |
|---|---|
| **Dashboard** | View fleet KPIs and charts for a selected date range. |
| **Upload dataset** | Add a CSV file and start validation. |
| **Datasets** | View uploaded files, their status, previews, and processing actions. |
| **Model evaluation** | Review model performance and choose the active model. |
| **Cleaning recommendations** | See ranked panels that may need cleaning and record cleaning work. |
| **Predictions** | Estimate power from weather and operating conditions. |
| **Loss assessment** | Compare actual power with expected power and understand the loss. |
| **Forecast** | Estimate production for the next one to seven days. |
| **Settings** | Manage your account and workspace details. |

On a smaller screen, select **Menu** to open the navigation drawer.

---

## 4. Uploading and processing a dataset

Uploaded data is the foundation for the dashboard, audit, and cleaning recommendations.

### Prepare the CSV file

The file must:

- Be a CSV file.
- Be no larger than **20 MB**.
- Contain at least **100 data rows** for a useful fleet audit.
- Include the required reading information, such as timestamp, actual power, and irradiation.
- Use valid numeric values and readable dates.

The file may also include module temperature, ambient temperature, humidity, cloud cover, wind speed, plant, inverter, and panel information. If some optional weather columns are missing, the application may apply defaults and show that clearly in the validation results.

### Upload the file

1. Open **Upload dataset**.
2. Drop the CSV file into the upload area, or select **Browse files**.
3. Confirm that the correct file name and size are shown.
4. Select **Upload and validate**.

The application accepts the file and opens its dataset page. Validation may take some time for a large file.

### Dataset statuses

The dataset moves through the following statuses:

| Status | Meaning | What you should do |
|---|---|---|
| **Queued** | The file is waiting to be checked. | Wait for validation to begin. |
| **Validating** | The application is checking the file and its values. | Wait for validation to finish. |
| **Validated** | The file passed validation. | Review the checks and select **Process dataset**. |
| **Invalid** | One or more important checks failed. | Read the checks, correct the CSV, and upload it again. |
| **Processing** | The readings and predictions are being prepared. | Wait for processing to finish. |
| **Processed** | The data is ready for analytics and auditing. | Open the dashboard or view the audit. |
| **Failed** | Processing could not finish. | Review the error and select **Try again** or reprocess the dataset. |

### Review validation checks

The dataset page shows:

- Total rows.
- Accepted rows.
- Rejected rows.
- A preview of the first rows.
- Each validation check.
- The seriousness of each check.
- The affected row count.
- A suggested fix when available.

Checks marked **error** must be fixed before processing. **Warning** checks should be reviewed but may not prevent processing. **Defaulted** checks mean the application supplied a value because an optional column was missing; this can affect the results.

### Process the dataset

After the status becomes **Validated**:

1. Review the preview and checks.
2. Select **Process dataset**.
3. Wait while the progress indicator advances.
4. When processing finishes, select **View audit** or open the **Dashboard**.

Processing creates the readings and derived results used by the rest of the application. Do not close the browser because the process is still running unless you are comfortable returning later to check the status.

### Manage existing datasets

Open **Datasets** to:

- Open a dataset.
- View its status and processing date.
- Open its audit when it is processed.
- Reprocess a processed or failed dataset.
- Delete a dataset after confirming the action.

Reprocessing is useful when you want to run the dataset again using a different active model.

---

## 5. Using the Dashboard

The Dashboard gives a high-level view of your workspace for a selected date range.

### Select a date range

Use the date controls near the top of the page to choose the period to analyze. Changing the range refreshes the KPIs and charts.

The dashboard supports a maximum range of **366 days**. If the start date is after the end date, correct the dates before continuing.

### Read the KPI cards

The KPI cards summarize the selected period:

- **Total solar panels** — the number of panels in the workspace.
- **Average soiling ratio** — an estimate of output reduction associated with soiling. It is derived from weather-corrected performance, not from a dedicated dirt sensor.
- **Panels requiring cleaning** — panels currently identified as needing attention.
- **Fleet performance ratio** — actual fleet output compared with weather-adjusted expected output.
- **Energy lost** — estimated energy not produced during the selected period.

If no processed data exists, the dashboard displays empty states and provides a link to upload a dataset.

### Read the charts

#### Soiling over time

This chart shows the average soiling ratio and the 90th-percentile value over time. You can change the chart between daily and weekly views.

Blank sections mean there was not enough reliable data for that time bucket. A blank is not the same as zero soiling.

The confidence indicator shows how much trust to place in the available readings. Confidence is affected by the number of readings, cloud cover, and outage readings.

#### Distribution

The distribution chart shows how frequently a selected measurement occurs across the date range. Use the feature selector to inspect available measurements such as irradiation, temperature, or hour of day.

#### Box plot

The box plot helps you understand the typical range of a selected measurement. It shows the middle values, normal spread, and unusual readings.

#### Correlation heatmap

The heatmap shows how strongly measurements move together. Values close to **1** indicate that two measurements tend to rise together; values close to **-1** indicate that one tends to rise while the other falls. A value near **0** means little linear relationship.

Correlation does not prove that one measurement causes another.

#### Scatter plot

The scatter plot compares two measurements point by point.

- The default X axis is **Irradiation**.
- The default Y axis is **Module temperature**.
- Use the X and Y selectors to compare other available features.

The chart may show a sample of readings when the selected period contains many points. This keeps the chart readable while preserving the total reading count.

---

## 6. Reviewing a dataset audit

Open a processed dataset and select its audit link.

The audit provides a fleet-level review of the selected dataset:

- Summary measurements for the fleet.
- Daily actual power.
- Daily expected power.
- Loss and performance information.
- Results for each inverter.

### Actual versus expected power

The daily power chart has two lines:

- **Actual power** — a solid line showing recorded production.
- **Expected power** — a dotted/dashed line showing weather-adjusted expected production.

When actual power is consistently below expected power, the fleet may be experiencing soiling, shading, thermal effects, equipment problems, or another operational issue.

Use the **Algorithm** selector to compare audit results using another available model. Use the **Plant** selector to focus on one plant instead of the full fleet.

If the dataset has not been processed, the audit cannot be viewed. Return to the dataset page and process it first.

---

## 7. Cleaning recommendations

Open **Cleaning recommendations** after processing a dataset.

The application ranks panels using factors such as:

- Soiling level.
- Percentage of power loss.
- Whether the problem is getting worse.
- How long it has been since the panel was cleaned.
- The amount of energy that may be recovered.

### Recommendation bands

| Band | Meaning |
|---|---|
| **Urgent** | Investigate and prioritize soon. |
| **Soon** | Plan cleaning or inspection in the near term. |
| **Monitor** | Watch the panel and review its trend. |
| **OK** | No immediate cleaning action is suggested. |

Use the summary buttons to filter the list by band. You can sort the recommendations by priority, soiling ratio, or recoverable energy.

### Mark a panel as cleaned

1. Find the panel in the recommendations list.
2. Select **Mark cleaned**.
3. Enter the cleaning date.
4. Add an optional note, such as the work performed or the array location.
5. Select **Confirm cleaning**.

The recommendation is recorded and the panel can be reviewed later in **Cleaning history**.

The application does not send automatic notifications. Check this screen regularly when managing maintenance work.

### View cleaning history

Open **Cleaning history** from the cleaning screen to see:

- Panel ID.
- Cleaning date.
- Notes.
- The user who recorded the work.
- The soiling ratio before cleaning, when available.

Use the panel ID filter to find a particular panel.

---

## 8. Power predictions

Open **Predictions** to estimate expected AC power from current or planned conditions.

Enter:

- Irradiation.
- Ambient temperature.
- Module temperature.
- Relative humidity.
- Cloud cover.
- Wind speed.
- Hour of day.
- Number of inverters.

You may choose a specific model or leave the selection on the workspace/server default. Select **Estimate power** to calculate the result.

The result includes:

- Estimated power per inverter.
- Estimated total power for the station.
- A comparison across the available models.
- Derived values, including module temperature difference and time-of-day features.

Use this screen for a quick estimate. It does not replace measured production data.

---

## 9. Loss assessment

Open **Loss assessment** when you want to compare one actual power reading with the expected output for the same conditions.

Enter:

- Actual AC power.
- The weather and operating conditions.
- Optionally, a model.

Select **Assess loss**. The result shows:

- Actual power.
- Expected power.
- Power loss in kW.
- Loss percentage.
- Performance ratio.
- A status, such as healthy, warning, critical, outage, or underperformance.
- A diagnosis.
- A recommended action.

This is useful for investigating a particular event or reading. For a fleet-wide review over time, use the Dashboard and dataset audit.

---

## 10. Forecasting future production

Open **Forecast** to estimate production for one to seven days.

Enter:

- The location latitude.
- The location longitude.
- The number of forecast days.
- The number of inverters.
- Optionally, a model.

Select **Get forecast**.

The results include:

- A daily card for each forecast day.
- Peak station power.
- Total expected energy.
- The expected peak hour.
- Average cloud cover.
- Maximum temperature.
- An hourly station-power chart.

The forecast normally uses live weather information. If live weather is unavailable, the application shows a clear-sky estimate and clearly labels it as a fallback. Treat a fallback forecast as an estimate rather than a live-weather prediction.

---

## 11. Model evaluation

Open **Model evaluation** to understand how the available models perform and which model is active for the workspace.

The screen may show:

- Workspace evaluation metrics.
- The number and date range of samples.
- The active model.
- Test accuracy measurements.
- Feature importance values.
- A full benchmark table.

The available model choices include Gradient Boosting, XGBoost, Random Forest, and Linear Regression when they are loaded and available.

To change the active model:

1. Open the **Active model** section.
2. Select a loaded model.
3. Select **Save model**.

The active model is used for future predictions and processing choices. Existing processed results do not change automatically; reprocess a dataset when you need results generated with the new model.

---

## 12. Common situations and what to do

### The dashboard is empty

Upload and process a dataset first. Also check that the selected date range includes the dates in the dataset.

### A dataset is invalid

Read the validation table, especially checks marked **error**. Correct the CSV column names, dates, numeric values, or ranges, then upload the corrected file.

### The dataset is taking a long time

Large files may take time to validate or process. Return to the dataset page later to check the status. If it eventually changes to **Failed**, use the displayed error and select **Try again** or reprocess it.

### A chart contains blank areas

Blank areas usually indicate that there was not enough reliable data for that period. Choose another date range or review the dataset validation checks.

### A chart or result cannot load

Select **Retry** or **Try again** where available. Confirm that the API/server is available and that you are still signed in. If the issue continues, note the screen, date range, and dataset involved when contacting support.

### The audit says the dataset is not processed

Return to the dataset details page and select **Process dataset**. The audit becomes available only after processing finishes successfully.

### The cleaning list is empty

Make sure a dataset has been processed. If there are still no recommendations, the workspace may not have enough readings or no panels currently meet the recommendation criteria.

---

## 13. How to interpret the main terms

| Term | Plain-language meaning |
|---|---|
| **Actual power** | Power that was recorded from the solar equipment. |
| **Expected power** | Power the model estimates should have been produced under the recorded conditions. |
| **Power loss** | The difference between expected and actual power. |
| **Performance ratio** | Actual power compared with expected power. |
| **Soiling ratio** | An estimated reduction associated with dirt or soiling, derived from weather-corrected performance. |
| **Confidence** | An indication of how complete and reliable the readings are for a result. |
| **Recoverable energy** | Estimated energy that may be regained after cleaning or correcting the issue. |
| **Model** | A mathematical method used to estimate expected solar power. |

Remember that model-based values are estimates. Use them together with equipment checks, site conditions, and operator judgment.

---

## 14. Recommended daily routine

For regular operations, use this routine:

1. Open the Dashboard and review the selected date range.
2. Check the fleet performance ratio, energy lost, and panels requiring cleaning.
3. Review the soiling trend and confidence.
4. Open Cleaning recommendations and prioritize urgent or soon items.
5. Record completed cleaning immediately with the date and a useful note.
6. Review the dataset audit when actual power is consistently below expected power.
7. Use Loss assessment to investigate individual readings.
8. Use Forecast to plan around expected production and weather.
9. Review Model evaluation when comparing model behavior or changing the active model.

