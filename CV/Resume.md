# Seongwon Jang

Robotics Perception Engineer specializing in 3D vision, camera-LiDAR fusion, and bimanual manipulation.

Gwangju-si, South Korea | 010-7106-7147 | [jungseonglian@gmail.com](mailto:jungseonglian@gmail.com) | [GitHub](https://github.com/JungSeong) | [LinkedIn](https://www.linkedin.com/in/seongwonjang/) | [Hugging Face](https://huggingface.co/JungSeong2)

## Experience

**Physical AI & Robotics SW Engineer, Agent Team** | Oct 19, 2026 - Present<br>
Tommoro Robotics | Seoul, South Korea<br>
**Bimanual Humanoid Robot with a VLA Model on a Korean-Developed NPU (KTR, NIPA)**

- Achieved **100% pick accuracy** and **100% instruction-following accuracy** across **30 real-world trials** in which the robot selected and picked the requested product.
- Ran the HABILIS BRAIN LIGHT ZERO vision-language-action (VLA) model on NVIDIA Jetson Orin and a MOBILINT NPU. End-to-end inference reached **3 FPS**, and the action head ran at **29.997 FPS**.
- Completed a live demonstration of VLA-guided picking at [ST Center](https://www.stcenter.or.kr/) (Science and Technology Convention Center) in Seoul, South Korea.
- Implemented a CONE-DA-based data auto-collector in ROS 2 for grasping, lifting, handover, and placement. It synchronized three camera streams with the robot clock and recorded **1,200 successful demonstrations** across three products and two subtasks (600 per subtask, 479,738 frames at 30 FPS).
- Generated handover and placement trajectories in Isaac Sim by varying initial poses and checking wrist orientation and clearance around the box.

**Research Intern** | Jul 2025 - Sep 2025<br>
Ulsan National Institute of Science and Technology (UNIST) | Ulsan, South Korea

- Developed and benchmarked a parameter-efficient fine-tuning method for mixture-of-experts (MoE) models.

## Selected Projects

### [AI for Industry Challenge](https://github.com/Team-Physic/aic-physic) | Team Leader | UR5e, ROS 2, Gazebo

- Achieved a median 3D port localization error of **0.302 mm** (95th percentile 0.726 mm) across 167 successful triangulations by matching YOLO keypoints from three camera views.
- Used a multi-view bilinear cross-attention model to align cables. Compared with the worst case tested, mean absolute error fell 21.3% for position (XYZ) and 16.5% for orientation (roll, pitch, yaw).
- Built ROS 2 nodes in C++ and Python to vary lighting, port layouts and camera poses in Gazebo and upload simulated peg-in-hole datasets to Hugging Face.

## Selected Projects

### [Mobin](https://github.com/Team-Physic/mobin) | Individual Project | TurtleBot3 simulation, ROS 2, PCL

- Cut missed detections from **570 to 3** by using LiDAR point counts to distinguish people from the background. On the same 997 frames with 635 ground-truth observations, F1 rose from 15.51% to 91.07% and IDF1 from 5.49% to 42.22%.
- Built a ROS 2 tracker that associates camera detections with 3D LiDAR points, predicts motion with a Kalman filter and assigns person IDs using Mahalanobis gating and the Hungarian algorithm.
- Filtered out LiDAR returns more than 5 cm behind the nearest point at each camera pixel. In an occlusion test, this removed six wall points while retaining all three points on the person.

### [RoboDine](https://github.com/addinedu-roscamp-4th/roscamp-repo-2) | Team Member | myCobot 280, Pinky, ROS 2

- Reduced mean object localization error from **8.99 mm to 7.76 mm** across 10 trials against an ArUco reference by tuning YOLO pose estimation and applying solvePnP with calibrated camera intrinsics.
- Combined monocular vision and 2D LiDAR in a ROS 2 node that stops the robot for moving obstacles within 30 cm and steers around stationary obstacles within 20 cm.

### [Structural Stability Prediction](https://github.com/whyz-dev/structure-stability) | Team Member | Vision Modeling, PyTorch

- Reduced log loss by **48.2%** relative to feature fusion using bidirectional cross-attention between front and top views.
- Cut log loss by 86.3% against the competition baseline using VideoMAE features and distillation regularization.

## Technical Skills

- **Programming and Tools** — C++, Python, PyTorch, Docker, Git, Ubuntu, DDS, shared memory
- **Robotics** — ROS 2 (Jazzy, Kilted), Isaac Sim, Gazebo, FK/IK, bimanual manipulation
- **Perception** — OpenCV, PCL, camera calibration, camera-LiDAR fusion, multi-object tracking
- **Computer Vision** — YOLO, 3D pose estimation, triangulation, RANSAC, VideoMAE, cross-attention
- **Robot Learning** — Vision-language-action models, imitation learning, CONE-DA
- **Edge AI** — NVIDIA Jetson Orin, MOBILINT NPU

## Education

**Sejong University** | Feb 2026<br>
Bachelor's Degree in Electronic Information and Communication Engineering | Seoul, South Korea<br>
GPA 4.02/4.5, Major GPA 4.13/4.5

## Awards and Credentials

- **Top Award** — ROS 2 and AI Bootcamp in Autonomous Driving and Robotic Manipulation (2025)
- **Excellence Award** — IN-JEJU IoT Innovation Challenge (2024)
- **Credentials** — Engineer Information Processing (Dec 2025) | Korean Class 2 Regular Driver's License (Oct 2020)
- **Languages** — Korean (native) | English (OPIc IH, Mar 2026 and TOEIC 925, Jun 2025)
