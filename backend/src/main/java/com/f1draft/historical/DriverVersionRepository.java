package com.f1draft.historical;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface DriverVersionRepository extends JpaRepository<DriverVersion,Long> { List<DriverVersion> findAllByOrderBySeasonDescIdAsc(); }
