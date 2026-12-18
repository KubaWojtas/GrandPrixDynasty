package com.f1draft.historical;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface ConstructorSeasonRepository extends JpaRepository<ConstructorSeason,Long> { List<ConstructorSeason> findAllByOrderBySeasonDescNameAsc(); }
